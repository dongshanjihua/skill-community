# Skill 内享 · v2.3 增量 PRD（原计划尾巴：敏感词服务端校验 + 词库管理真写 + 统计真实）

> 文档角色：产品经理（许清楚 / Alice）
> 适用阶段：v2.3 增量（**基于 v2.2 已上线状态**，只描述变更）
> 阅读对象：主理人、架构师、开发
> 关联：`ARCHITECTURE-落地版.md` G 节 T1-T11（本 PRD 为 T5 残项 + T10 残项）
> 目标：补上真正的服务端安全边界（敏感词强制校验）与剩余统计真实化（词库管理真写、阅读量、评分聚合）

---

## 1. 变更摘要

### 1.1 本轮范围（用户已授权主理人定）
| 项 | 现状 | 本轮 |
|----|------|------|
| 敏感词校验 | 仅前端本地常量 `detectSensitiveWords`（可被绕过） | **服务端强制校验**（触发器 + RPC，任何直接写都被拦截） |
| 敏感词库管理 | AdminPage 增删只改本地 state.sensitiveWords | **真写 sensitive_words 表**（RLS 仅管理员已就绪） |
| 阅读量 reads | 从不增长（guard 挡普通用户直改） | **真实计数**（SECURITY DEFINER RPC `record_view`） |
| 评分聚合 | v2.2 已知 P2 边界：ratings 真写但 posts.rating_avg 不更新 | **触发器权威聚合**（自动重算 rating_avg/rating_count） |

### 1.2 现状基线（已核对代码/迁移）
- 迁移序列 0001-0007 完整（0006=storage_skillhub、0007=rpc_withdraw_republish）→ **本轮迁移编号 0008**
- **`guard_post_write` 是 0007 重组版**（含 `app.rpc_status_transition` 豁免分支），非 0003 原版——REQ-V23-01 的检测要加在**此版本**上
- `republish_post` RPC（0007，security definer）已存在——REQ-V23-01 需在其中加校验
- `sensitive_words` RLS：仅管理员可读写（0003）；表有 unique(word)
- 前端：`detectSensitiveWords` 在 selectors.js；PublishPage 已用本地检测；AdminPage 敏感词 tab 调用 ADD_SENSITIVE_WORD（AdminPage.jsx:328）/ REMOVE_SENSITIVE_WORD（:306）；createPost 错误路径已能展示服务端 error message
- 阅读量**展示已有**：DetailPage Stat「阅读」（IconEye + formatCount(post.reads)）——Q4 无需补展示
- 首页统计已真实（v2）：沉淀内容/覆盖分类/累计阅读（sum reads）/参与部门

### 1.3 技术路线
延续本项目「RLS + 触发器 + RPC」（security definer 函数绕过 RLS），**不使用 Edge Functions**。

---

## 2. 需求池（P0 全做）

> 通用验收：① 离线演示态（isSupabaseConfigured=false）保持原行为；② 真库失败 toast + 本地不动；③ 写函数统一 `{ok, error?}`；④ 迁移 0008 幂等（create or replace / IF NOT EXISTS / drop-create trigger）。

### REQ-V23-01 敏感词服务端强制校验
| 项 | 内容 |
|----|------|
| 功能 | 任何绕过前端的直接写（client INSERT posts、作者编辑、republish RPC）也被服务端强制拦截，命中敏感词即 raise，错误信息带命中词 |
| 后端 🔧 | ① 新建 **security definer 函数** `public.sensitive_hits(p_text text) returns text[]`（读 sensitive_words 返回命中词；definer 绕过 RLS——**guard_post_write 是 security invoker，直接 select sensitive_words 会因 RLS「仅管理员读取」对普通用户返回空，校验形同虚设，必须经 definer 函数读词库**）；授权：revoke public + grant execute to authenticated（anon 无 posts INSERT 策略，不需 grant）② 改造 `guard_post_write`（0007 版）INSERT 分支 + 作者更新分支：`title/summary/body` 任一命中 → `raise exception '内容命中敏感词：<词>'`；**is_admin 分支与 RPC 豁免分支（app.rpc_status_transition=on）跳过**（republish 内部显式校验）③ `republish_post` RPC 内、update 前同样调用 `sensitive_hits` 校验 |
| 前端 🖥️ | PublishPage 现有本地检测**保留**作即时提示；createPost 已把服务端 error message 展示（toast「发布失败，未写入服务器：…」）——服务端拦截信息自然带出，仅需确认错误文案友好（可把命中词单独提示，见 Q7） |
| 验收 | 前端禁用后直接 insert 含敏感词帖子 → 被拒；republish 含敏感词内容 → 被拒；错误信息含命中词；admin 审核操作不受影响 |

### REQ-V23-02 敏感词库管理真写
| 项 | 内容 |
|----|------|
| 功能 | AdminPage 敏感词 tab 增删 → 真写 sensitive_words 表 |
| 后端 🔧 | RLS 已就绪（0003「仅管理员新增/删除」），client 直写即可；建议同时 INSERT audit_logs（「词库更新」动作，admin 写审计 RLS 已放行 + guard 自动填 actor），保持审计闭环（见 Q6） |
| 前端 🖥️ | 新增 `repository.addSensitiveWord(word)` / `removeSensitiveWord(word)`（统一 `{ok,error?}`）→ 成功 dispatch ADD_SENSITIVE_WORD / REMOVE_SENSITIVE_WORD；失败 toast 本地不动；重复词（表 unique 冲突）toast 提示 |
| 验收 | 真库增删后 sensitive_words 表同步；刷新后词库保持；重复新增被拦截；审计可追溯 |

### REQ-V23-03 阅读量真实计数
| 项 | 内容 |
|----|------|
| 功能 | 详情页打开 → 真实 +1 reads |
| 后端 🔧 | 新建 **SECURITY DEFINER RPC** `record_view(p_post_id uuid)`：`update posts set reads = reads + 1 where id = p_post_id`；**关键：RPC 内 update posts 仍会触发 guard_post_write（触发器不因 definer 跳过），普通用户上下文会因 `new.reads is distinct from old.reads` 被拦** → RPC 内必须 `perform set_config('app.rpc_status_transition','on',true)` 走豁免（事务级，自动清除），或新增独立豁免开关（见 Q5） |
| 前端 🖥️ | 新增 `repository.recordView(postId)`（supabase.rpc）；DetailPage mount 时调用（fire-and-forget，失败静默不影响阅读体验，也不 toast 打扰浏览者）；阅读量展示已有，无需改动 |
| 验收 | 打开详情页 N 次 → posts.reads 真实 +N；未登录浏览者也可 +1；刷新后首页累计阅读/详情阅读数更新 |

### REQ-V23-04 评分权威聚合
| 项 | 内容 |
|----|------|
| 功能 | ratings 表变化 → 自动重算 posts.rating_avg / rating_count（round 1 位） |
| 后端 🔧 | 新建 **security definer 聚合函数 + 触发器**：ratings 表 AFTER INSERT/UPDATE/DELETE → `update posts set rating_avg=round(avg(value),1), rating_count=count(*) …`；**关键：聚合要 update posts，而 posts 有 guard_post_write，普通用户评分的触发器上下文（invoker）会被 guard 拦（`new.rating_avg is distinct from old.rating_avg → raise`）** → 聚合函数必须 security definer + 事务内 `set_config` 走豁免（或新增独立开关，见 Q5）；镜像列 `rating` 同步更新（0002 兼容列，避免 repository 读到旧值） |
| 前端 🖥️ | 详情页/卡片评分**直接读 posts.rating_avg / rating_count**（mapPost 已映射 rating/ratingCount 镜像，聚合更新后自然真实）；本地 reducer 的 RATE_POST 不再自行重算 posts.rating（或保留即时反馈，下次 hydrate 用真库值覆盖——低并发内部工具可接受，见 Q3 备注） |
| 验收 | 多人评分/改分/删分后 posts.rating_avg 与 ratings 表一致（round 1 位）；详情页均分真实；刷新后不变 |

### 首页统计随之真实（复核，无新增开发）
- 累计阅读 = sum(posts.reads)（REQ-V23-03 后真实增长）
- 评分均值 = posts.rating_avg（REQ-V23-04 后权威）
- 覆盖分类 / 参与部门：v2 已真实 ✅

---

## 3. 用户故事（US 更新，增量）

| 编号 | 用户故事 |
|------|----------|
| US-14 | 作为**普通用户**，我希望即使绕过前端直接提交，敏感词也会被服务端拦截，以便社区内容始终合规。 |
| US-15 | 作为**管理员**，我希望敏感词库增删真实落库并留审计，以便刷新后词库保持、变更可追溯。 |
| US-16 | 作为**浏览者**，我希望每次打开详情页都真实累计阅读量，以便首页/详情阅读数可信。 |
| US-17 | 作为**用户**，我希望评分后均分由全站真实评分聚合，以便详情页均分反映真实口碑。 |

---

## 4. UI 变更（无布局级大改，仅点位列明）
- **PublishPage**：服务端拦截时 toast 文案确认友好（含命中词，如「发布失败：内容命中敏感词「内部机密」」）；本地即时检测保留（体验层）
- **AdminPage 敏感词 tab**：增删按钮点击后轻量处理中态（可选）；失败 toast 本地不动
- **DetailPage / PostCard**：评分展示直接读 rating_avg（数据来源变化，UI 不动）
- **阅读量**：展示已有，无改动

---

## 5. 待确认问题（默认值已给，可挑战）

| 编号 | 问题 | 影响 | 建议默认 |
|------|------|------|----------|
| Q1 | 敏感词校验字段范围：title+summary+body vs 全部文本字段？ | 拦截覆盖面 vs 误伤 | **title+summary+body（默认）+ tags**（tags 是用户自填文本，成本低）；link/zip 不校验（URL/文件名，易误伤） |
| Q2 | record_view 是否要登录：无需登录（浏览者也可 +1）vs 仅登录用户？ | 统计口径 + 实现 | **无需登录（默认）**；防重复刷量 P2（如会话内去重 / 时间窗口限流） |
| Q3 | 评分聚合：触发器（自动，推荐）vs 评分时调 RPC？ | 自动性 vs 可控性 | **触发器（默认）**；注意必须 security definer + guard 豁免（见 REQ-V23-04 关键点）；前端本地 RATE_POST 的 posts.rating 重算可保留为即时反馈，真库聚合为准 |
| Q4 | 阅读数展示：是否缺失需补？ | UI | **已存在**（DetailPage Stat「阅读」），无需补 |
| Q5 | guard 豁免开关：record_view / 评分聚合**复用 `app.rpc_status_transition`** vs 新增独立开关（如 `app.rpc_system_write`）？ | 安全语义清晰度 | **建议新增独立开关**（语义清晰，避免与 withdraw/republish 混淆误放行） |
| Q6 | 敏感词库增删是否同时写 audit_logs（审计闭环）？ | 审计完整性 | **建议写**（「词库更新」动作，admin 写审计 RLS 已放行） |
| Q7 | 服务端拦截后前端展示：现有 toast（带 error message）够用 vs 单独 Alert 面板（列出命中词）？ | 体验 | **现有 toast 够用**（本轮从简）；如需更好体验可在 PublishPage 用 Alert 高亮命中词，下轮 |
| Q8 | 迁移 0008 是否一次包含全部（sensitive_hits + guard 改造 + republish 校验 + record_view + 评分聚合触发器 + 授权）？ | 迁移组织 | **建议一个迁移文件**（幂等，团队 review 一次过） |

---

> 备注：本 PRD 只覆盖产品侧结论（变更摘要、需求池、用户故事、UI 变更点、待确认）。**guard 触发器改造细节、definer 函数授权、豁免开关实现、评分聚合 SQL、任务拆分由架构师/工程师输出**，本文不做技术决策。
