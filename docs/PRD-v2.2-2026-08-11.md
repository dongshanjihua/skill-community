# Skill 内享 · v2.2 增量 PRD（补齐真库闭环）

> 文档角色：产品经理（许清楚 / Alice）
> 适用阶段：v2.2 增量（**基于 v2.1 已上线状态**，只描述变更）
> 阅读对象：主理人、架构师、开发
> 关联文档：`docs/PRD-v2-2026-08-11.md`（v2）、`docs/PRD-v2.1-2026-08-11.md`（v2.1）
> 目标：把 App 内仍为「本地 reducer 态、刷新即丢」的 6 类互动改为真写 Supabase，补齐真库闭环

---

## 1. 变更摘要

### 1.1 目标
用户已拍板本轮做「真库闭环」：把以下互动从本地态升级为**真写 Supabase**，刷新后数据不丢、可追溯。

### 1.2 现状基线（已核对代码）
| 项 | 状态 |
|----|------|
| 已写真库 | ✅ 发布 createPost（含 v2.1 media）、登录/注册、hydrate 读、个人主页 updateProfile |
| 仍本地态（本轮改造） | ⚠️ 审核 MODERATE、评论 ADD_COMMENT、评分 RATE_POST、收藏 TOGGLE_FAVORITE、草稿 SAVE_DRAFT/DELETE_DRAFT、通知已读 READ_NOTIFICATION/READ_ALL_NOTIFICATIONS |
| 表 / RLS | ✅ 全部就绪（favorites/comments/ratings/drafts/notifications/audit_logs，0001/0002/0003），**本轮无需新迁移** |
| repository 写函数 | ⚠️ addComment / ratePost / saveDraft / deleteDraft 已存在但**页面未调用**、返回不规范（吞错/无统一 `{ok,error}`）；**缺** moderatePost、toggleFavorite（真写）、markNotificationRead / markAllNotificationsRead |
| 前端真写约定 | 沿用 v2 createPost 模式：**先真库成功 → 再 dispatch 本地；失败 toast + 本地不动**，杜绝假成功 |

### 1.3 关键调用点（改造落点）
- 审核：`AdminPage.jsx`（approve / reject / takedown / 恢复上架=approve，均 `dispatch MODERATE`）
- 评论 / 评分 / 收藏：`AppContext.jsx`（addComment / ratePost / toggleFavorite → requireLogin → dispatch）
- 草稿：`PublishPage.jsx`（SAVE_DRAFT）、`ProfilePage.jsx`（DELETE_DRAFT）
- 通知已读：`AdminPage.jsx`（notice tab：READ_NOTIFICATION / READ_ALL_NOTIFICATIONS）
- 撤回 / 重提：`ProfilePage.jsx`（WITHDRAW_POST / REPUBLISH_POST）

---

## 2. 需求池（P0 全做）

> 通用验收（所有 REQ 共同遵守）：① 离线演示态（isSupabaseConfigured=false）保持现有本地行为不变；② 真库态失败必须 toast 报错、本地不假改；③ 所有写函数统一返回 `{ok, error?}`；④ 真库成功后本地同步，刷新后数据不丢。

### REQ-V22-P0-01 审核真写（MODERATE）
| 项 | 内容 |
|----|------|
| 功能 | AdminPage 通过 / 拒绝 / 下架 / 恢复上架 → `repository.moderatePost(postId, action, reason)` |
| 后端 🔧 | **client 直写即可，无需 RPC**（已核对：admin 角色被 `guard_post_write` 放行 `is_admin → return new`；posts RLS「管理员更新」放行；audit_logs「仅管理员写」+ `guard_audit_log_write` 自动填 actor；notifications「管理员新增」放行）：① PATCH posts（status / review_result / reject_reason）② INSERT audit_logs（action=通过/拒绝/下架，note=reason）③ INSERT notifications（**作者通知**：审核结果；是否含管理员广播见 Q4） |
| 前端 🖥️ | AppContext/AdminPage 真库模式：调 `moderatePost` 成功 → dispatch 局部 MODERATE + 追加本地 auditLog/notifications（推荐，见 Q1）；失败 toast + 本地不动 |
| 验收 | 真库审核后 posts / audit_logs / notifications 三表均变化；作者在通知看到审核结果；刷新后状态保持 |

### REQ-V22-P0-02 评论真写（ADD_COMMENT）
| 项 | 内容 |
|----|------|
| 功能 | DetailPage 评论框 → `repository.addComment` 增强：`.insert(...).select().single()` **返回真实 comment**（含作者快照 + mine 派生），不再只 `{ok:true}` |
| 前端 🖥️ | AppContext.addComment 真库模式：成功后用**返回的真实 comment** dispatch ADD_COMMENT（替换本地拼装）；失败 toast + **保留输入框内容** |
| 验收 | 真库评论后 comments 表有行；「我的评价」reviews 视图可见；刷新不丢 |

### REQ-V22-P0-03 评分真写（RATE_POST）
| 项 | 内容 |
|----|------|
| 功能 | DetailPage 星级 → `repository.ratePost` upsert ratings（改为统一返回 `{ok,error?}`，失败不吞错） |
| 前端 🖥️ | 成功后 dispatch RATE_POST（**成功后更新，本轮不做乐观更新**，见 Q2）；本地 posts.rating/ratingCount 聚合沿用 reducer 现有逻辑 |
| 后端注意 🔧 | `posts.rating_avg/rating_count` 为权威镜像列，**普通用户被 guard 挡不能直改**；本轮建议 ratings 真写 + 前端本地聚合展示即可，权威聚合（RPC/触发器）放 P2（见 Q3） |
| 验收 | 真库评分后 ratings 表 upsert（post_id+user_id 唯一）；刷新后我的评分态保持（hydrate 已读 ratings ✅） |

### REQ-V22-P0-04 收藏真写（TOGGLE_FAVORITE）
| 项 | 内容 |
|----|------|
| 功能 | `repository.toggleFavorite(postId, userId)`（现为 no-op）：查 favorites 是否存在 → insert / delete → 返回 `{ok, action:'added'\|'removed', error?}` |
| 前端 🖥️ | 成功后 dispatch TOGGLE_FAVORITE（本地按 has 反转）；失败 toast + 本地不动 |
| **硬缺口（必补）** 🖥️ | **当前 HYDRATE 未拉 favorites**（AppContext hydrate 8 项无 favorites、reducer HYDRATE 无 favorites 字段）→ 收藏真写后**刷新收藏态仍会丢**。REQ-V22-P0-04 必须同时补：repository.fetchFavorites()（RLS「favorites 本人读」已就绪）+ hydrate 并入 favorites |
| 验收 | 真库收藏后 favorites 表增/删对应行；**刷新后收藏态保持**；详情页/个人页收藏一致 |

### REQ-V22-P0-05 草稿真写（SAVE_DRAFT / DELETE_DRAFT）
| 项 | 内容 |
|----|------|
| 功能 | `repository.saveDraft`：**去掉离线 id**（让 DB 生成 UUID，README 已注明）、改统一返回 `{ok,error?}`、成功后返回真实 draft；`repository.deleteDraft`：改统一返回 `{ok,error?}` |
| 前端 🖥️ | 成功后 dispatch SAVE_DRAFT（用返回的真实 draft）/ DELETE_DRAFT；失败 toast + 本地不动 |
| 验收 | 真库草稿增删后 drafts 表同步；刷新后 ProfilePage「草稿」tab 读到真库（hydrate 已读 drafts ✅） |

### REQ-V22-P0-06 通知已读真写（READ_NOTIFICATION / READ_ALL_NOTIFICATIONS）
| 项 | 内容 |
|----|------|
| 功能 | 新增 `repository.markNotificationRead(id)` / `markAllNotificationsRead()`：PATCH notifications `unread=false`（RLS「本人 update」+ `guard_notification_update` 仅允许改 unread，已就绪） |
| 前端 🖥️ | 成功后 dispatch READ_NOTIFICATION / READ_ALL_NOTIFICATIONS；失败 toast |
| 验收 | 真库通知 unread 状态更新；TopNav 铃铛角标 / AdminPage notice tab 刷新后不恢复 |

### REQ-V22-P0-07 撤回 / 重提真写（WITHDRAW_POST / REPUBLISH_POST）
| 项 | 内容 |
|----|------|
| 功能 | ProfilePage 撤回（normal/pending → removed）、整改后重提（rejected/taken-down → pending-review） |
| **技术判断（重要）** 🔧 | **不能走普通 client 直写 posts**：`guard_post_write` 会挡普通用户改 status（`new.status is distinct from old.status → raise`）；0003 注释亦明确「作者撤回/重提必须通过 SECURITY DEFINER RPC 校验 allowed transition」。需**新建 RPC**（如 `withdraw_post(post_id)` / `republish_post(post_id)`，SECURITY DEFINER，校验 author_id=uid + allowed transition + 写 audit_logs），**属于后端新增**（区别于 REQ-V22-P0-01 的 admin client 直写） |
| 前端 🖥️ | 真库模式调 RPC 成功 → dispatch WITHDRAW_POST / REPUBLISH_POST（本地已有）+ 追加 auditLog |
| 验收 | 真库撤回后 posts.status=removed 前台不可见；重提后回 pending-review；审计留痕；刷新不丢 |
| 建议 | **纳入本轮**（与 MODERATE 同属状态流转，一起闭环避免遗留半本地态）；若排期紧可降级 P1，但需明确告知用户撤回/重提仍是本地态 |

---

## 3. 用户故事（US 更新，增量）

| 编号 | 用户故事 |
|------|----------|
| US-10 | 作为**管理员**，我希望审核（通过/拒绝/下架/恢复）真实落库并留审计、通知作者，以便刷新后状态不丢、责任可追溯。 |
| US-11 | 作为**普通用户**，我希望评论、评分、收藏、草稿都真实保存，以便刷新后它们都还在。 |
| US-12 | 作为**普通用户**，我希望通知已读状态真实保存，以便下次进来不会再次看到红点。 |
| US-13 | 作为**普通用户**，我希望撤回/重提真实生效，以便前台立即不可见、整改后重新进审核队列。 |

---

## 4. UI 变更（无布局级大改，仅交互状态点位列明）

| 位置 | 变更 |
|------|------|
| AdminPage 审核队列 | 审核按钮点击后加「处理中」禁用态（防重复提交）；成功/失败沿用 toast；文案可改为「正在写入服务器…」 |
| DetailPage 评论框 | 提交按钮加 loading；真库失败 toast 且**保留输入框内容**（现状是 dispatch 前校验，真库失败需拦截在 dispatch 前） |
| DetailPage 星级 / 收藏按钮 | 无布局改动；反馈沿用 toast；真库失败 toast 明确「未写入服务器」 |
| ProfilePage 草稿 tab | 删除草稿按钮加轻量确认/处理中态（可选）；失败 toast |
| AdminPage notice tab / TopNav 铃铛 | 已读点击反馈沿用；真库失败 toast |
| 全局 | 统一失败文案口径：「操作失败，未写入服务器：{原因}」（沿用 createPost 风格） |

---

## 5. 待确认问题（默认值已给，可挑战）

| 编号 | 问题 | 影响 | 建议默认 |
|------|------|------|----------|
| Q1 | 审核成功后本地同步方式：按返回 dispatch **局部**（posts 单条 + 追加 auditLog/notifications）vs re-hydrate 全量（简单但整页闪烁）？ | 体验 + 实现量 | **局部 dispatch（推荐）**；re-hydrate 作兜底 |
| Q2 | 评分 / 收藏是否乐观更新：先本地乐观 → 失败回滚 vs **成功后更新**？ | 体验 vs 复杂度 | **成功后更新（推荐本轮）**：真库延迟低，成功后更新足够顺滑，避免回滚复杂度 |
| Q3 | 评分后 `posts.rating_avg/rating_count` 权威聚合：本轮做不做？（普通用户被 guard 挡不能直改 posts 统计列） | 详情页均分真实性 | 本轮 **ratings 真写 + 前端本地聚合展示**；权威聚合（SECURITY DEFINER RPC 或触发器）**放 P2**；若要求详情页均分严格真实，则需建 `recalc_post_rating(post_id)` RPC，请架构师评估 |
| Q4 | 审核通知的收件人范围：通过/拒绝/下架/恢复 → **通知作者本人**；是否需要额外**管理员广播**（recipient_id=null）？ | notifications 表语义 | 状态变化都通知作者；广播可只在「新内容待审核」场景（现有 createPost 已隐含），审核结果不广播 |
| Q5 | **撤回 / 重提是否纳入本轮**？（技术判断：不能 client 直写，需 🔧 SECURITY DEFINER RPC） | 范围 + 后端工作量 | **建议纳入**（同 MODERATE 一起闭环状态流转）；排期紧则降 P1 并明示仍是本地态 |
| Q6 | **收藏 hydrate 补读**（REQ-V22-P0-04 硬缺口）：本轮补 `fetchFavorites` + hydrate，确认可接受？ | 收藏刷新一致性 | **必须补**（非可选项）：不补则收藏真写后刷新仍丢，违背「刷新不丢」验收 |

---

> 备注：本 PRD 只覆盖产品侧结论（变更摘要、需求池、用户故事、UI 变更点、待确认）。**RPC 实现（withdraw_post/republish_post、可选 recalc_post_rating）、audit_logs/notifications 具体写入字段、任务拆分由架构师/工程师输出**，本文不做技术决策。
