# Skill 内享 · v2.4 增量 PRD（打磨轮）

> 文档角色：产品经理（许清楚 / Alice）
> 适用阶段：v2.4 增量（**基于 v2.3 已上线状态**，只描述变更）
> 阅读对象：主理人、架构师、开发
> 关联：v2 / v2.1 / v2.2 / v2.3 PRD（docs/ 下）
> 目标：用户授权把「值得做 + 可选做」全做——清测试债、补浏览器级 E2E、上传进度真实化、阅读防刷、广播通知已读、孤儿文件清理

---

## 1. 变更摘要

| 编号 | 项 | 现状 | 本轮 |
|------|----|------|------|
| REQ-V24-01 | 测试债清理（30 个） | pages.smoke 13 条用旧式 `view` prop（App 已改 react-router，跑不起）；reducer.test 17 条导入已移除的 `AUTH_REQUIRED_VIEWS/resolveNavigateView`（import 即失败） | **测试全绿（0 失败）**，与当前实现对齐 |
| REQ-V24-02 | 浏览器级 E2E 脚本 | 无 | 交付可复跑 `scripts/e2e-browser.mjs`（CDP 驱动 Edge headless，参考 `D:/workbuddy-tmp/cdp-get-errors.mjs`） |
| REQ-V24-03 | 上传进度百分比 | FileUploader 用 supabase-js upload（**无进度回调**），显示不定态「上传中…」 | 真实进度百分比 + 进度条 |
| REQ-V24-04 | 阅读防刷 | `record_view` 每次打开 +1 无去重（0008 已落地） | 同帖 N 分钟只计 1 次（authenticated 服务端去重；anon 前端 localStorage 标记） |
| REQ-V24-05 | 广播通知已读 | RLS「本人更新」= recipient_id=auth.uid()，**广播行（recipient_id=null）连管理员也无法 update** | 补 RLS：管理员可标广播已读；普通用户只标自己的 |
| REQ-V24-06 | 孤儿文件清理 | removeItem 只移本地数组不删 storage；发布失败/被拦残留；撤回/删帖不联动删文件 | 上传区删除、发布失败清理、撤回/删帖联动删除 |

### 现状核对（已读代码/迁移）
- 迁移 0001-0008 完整（0008 = v2.3 敏感词+统计，record_view 无去重）→ **本轮迁移编号 0009**
- 0006 Storage 策略：公开读 + 认证上传（media/files 前缀）+ **本人删除（owner=auth.uid()）已就绪** → REQ-V24-06 前端 `storage.remove` 可行
- FileUploader：`progress: null` 不定态；已完成项可删（仅本地）；失败项可重试；**无清理逻辑**
- 广播通知：0003「管理员读广播」+「管理员新增」已就绪；**「本人更新」策略挡管理员改广播行**（guard 触发器对 admin return new 不挡，纯 RLS 缺口）
- E2E 参考：`cdp-get-errors.mjs`（Node 内置 WebSocket + CDP 9223）

---

## 2. 需求池（P0 全做）

> 通用验收：① 离线演示态保持原行为；② 真库失败 toast + 本地不动；③ 写函数统一 `{ok, error?}`；④ 迁移 0009 幂等。

### REQ-V24-01 测试债清理（目标：全绿 0 失败）
| 项 | 内容 |
|----|------|
| 功能 | 修好 pages.smoke.test.jsx（13 条）与 reducer.test.js（17 条），使 `npm test` 全绿 |
| 方案 🖥️ | **pages.smoke**：配 vitest jsdom 环境（`@testing-library/react` + `MemoryRouter`），按**当前 URL 路由实现重写**——render `<App/>` with `initialEntries`（`/`、`/discover`、`/login`、`/publish`、`/profile`、`/admin`、`/post/p01`），断言关键文本（如 admin 无权限态、审核队列、Top10 卡片）；**弃用已失效的 `view` prop / renderToString 模式**。**reducer.test**：删除 `AUTH_REQUIRED_VIEWS / resolveNavigateView` 导入与所有导航 action 断言（这些 API 已随 react-router 迁移移除），改为对当前 reducer 实际 action（SET_SEARCH / TOGGLE_FAVORITE / RATE_POST / ADD_COMMENT / MODERATE / SAVE_DRAFT / WITHDRAW_POST / REPUBLISH_POST / READ_NOTIFICATION / READ_ALL_NOTIFICATIONS 等）对齐的断言，删除或改写失配用例 |
| 验收 | `npm test` 0 失败；全仓无对已移除 API（`AUTH_REQUIRED_VIEWS`/`resolveNavigateView`/`view` prop）的引用；用例与当前实现语义一致（非凑数） |

### REQ-V24-02 真库浏览器级 E2E 脚本
| 项 | 内容 |
|----|------|
| 功能 | 交付 `scripts/e2e-browser.mjs`：CDP 驱动 Edge headless（参考 `cdp-get-errors.mjs` 模式），覆盖用户关键路径并断言**刷新后保持** |
| 流程 | ① 注册/登录（固定测试账号，见 Q2）→ ② 发布（含**敏感词拦截验证**：输入敏感词→提交被拦→改词→提交成功）→ ③ admin 审核通过 → ④ 评论/评分/收藏 → ⑤ 撤回/重提 → ⑥ **刷新页面后断言全部状态保持**（帖子 normal、评论/评分/收藏还在、通知已读保持） |
| 交付物 | `scripts/e2e-browser.mjs` + 脚本头注释/README（如何起 dev server、Edge headless 启动参数、断言清单、账号配置） |
| 说明 | 覆盖真库（需 Supabase 已配置）；发布标题用时间戳唯一化避免冲突；脚本可复跑（幂等或可重试） |
| 验收 | 本地起服务后可一键复跑；关键步骤断言全过；失败时输出明确的失败步骤与页面错误（复用 cdp-get-errors 的 console/runtime 错误抓取） |

### REQ-V24-03 上传进度百分比
| 项 | 内容 |
|----|------|
| 功能 | FileUploader 从「上传中…」不定态改为**真实进度百分比 + 进度条** |
| 可行方案（供架构师定，见 Q3） 🔧/🖥️ | **A. XHR 直传 Storage REST**：`POST {projectRef}/storage/v1/object/skillhub/{path}`，`Authorization: Bearer <access_token>`（`supabase.auth.getSession()` 取），`xhr.upload.onprogress` 计算百分比；成功后用返回的 Key 拼 publicUrl。**B. createSignedUploadUrl + XHR PUT**：先 `createSignedUploadUrl(path)` 拿签名 URL，再 XHR PUT 该 URL 并监听 onprogress。两者都能拿到真实进度；A 少一次请求更直接，B 走官方签名更规范 |
| 前端 UI 🖥️ | UploadPreviewGrid 上传中项：显示 `progress` 百分比进度条（0→100%）；完成/失败/重试状态保留；`inflight` 项携带 progress（现状为 null） |
| 验收 | 上传大文件（如图/视频）时进度条真实推进到 100%；完成显示成功；失败显示重试；不影响离线演示态 |

### REQ-V24-04 阅读防刷
| 项 | 内容 |
|----|------|
| 功能 | `record_view` 同帖 N 分钟内只计 1 次（N 默认 5 分钟，可调） |
| 后端 🔧 | **迁移 0009**：新建 `view_dedup(post_id uuid, user_id uuid, viewed_at timestamptz, primary key(post_id, user_id))`（RLS 收紧：仅服务端 definer 读写，不开放客户端策略）；改造 `record_view`：`auth.uid() is not null` 时先查 `view_dedup` 是否存在 N 分钟内的记录，有则直接返回不 +1，无则 `+1` 并 upsert `viewed_at=now()`；`auth.uid() is null`（anon）时照常 +1（**anon 靠前端标记，见下**） |
| 前端 🖥️ | DetailPage mount 调 `recordView` 前检查 localStorage（如 `skillhub.viewed.{postId}` 存 timestamp）：N 分钟内已计过则跳过调用；未计过则调用并写入 localStorage（**会话级防刷，尽力而为**）；authenticated 用户即使清 localStorage 也被服务端兜底去重 |
| 验收 | 同一登录用户 5 分钟内反复打开详情页 reads 只 +1；5 分钟后 +1；anon 同一会话刷新不重复 +1（localStorage），清 localStorage 后重新计数；不影响未登录浏览（仍可 +1） |

### REQ-V24-05 广播通知已读
| 项 | 内容 |
|----|------|
| 功能 | 管理员可把广播通知（recipient_id=null）标已读；普通用户仍只标自己的 |
| 后端 🔧 | **迁移 0009**：补 RLS 策略「notifications 管理员更新广播」`for update using (recipient_id is null and public.is_admin()) with check (recipient_id is null and public.is_admin())`；guard_notification_update 对 admin 已 return new（不挡）✅ |
| 前端 🖥️ | 现有 `markNotificationRead / markAllNotificationsRead`（v2.2）在 admin 上下文对广播行生效即可；AdminPage notice tab「全部已读」对广播生效 |
| 验收 | 管理员标广播已读成功（RLS 放行）、刷新后保持；普通用户看不到广播、不能标；普通用户标自己的通知仍正常 |

### REQ-V24-06 孤儿文件清理
| 项 | 内容 |
|----|------|
| 功能 | 消除 storage 残留孤儿文件：上传区删除、发布失败/被拦、撤回/删帖时**联动删除**（P2 定时任务除外） |
| 场景与方案 🖥️（storage「本人删除」策略已就绪，前端 `storage.remove` 可行） | ① **上传区手动删除**：removeItem 对已完成项，同时 `storage.remove([path])`（需在上传完成时保存 path，从 publicUrl 反解或内部字段携带）；② **发布失败/被拦**：PublishPage createPost 失败或服务端敏感词拦截时，清理**本次已上传但未入帖**的文件（入帖成功则不删）；③ **撤回**：media 保留（帖子留档展示），**files/（Skill 安装包）删除** + `acquire.file` 置空（资源下线，语义="撤回=不再提供下载，内容留档"，见 Q6）；④ **删帖（admin 删除）**：media + files 全删 |
| 交互 | 撤回/删帖/发布失败 toast 文案说明清理结果（如「已撤回，Skill 文件已移除，内容留档」） |
| 验收 | 上传后取消/发布失败/被拦 → storage 对应文件消失；撤回 → files/ 无该帖文件、media 保留、详情页留档可见；发布成功 → 文件被帖子引用且不误删；admin 删帖 → 文件全删 |

---

## 3. 用户故事（US 更新，增量）

| 编号 | 用户故事 |
|------|----------|
| US-18 | 作为**团队**，我希望测试全绿无老债，以便后续迭代能放心改动、不踩旧断言。 |
| US-19 | 作为**主理人/测试者**，我希望一键复跑浏览器 E2E，以便快速验证关键路径与「刷新后保持」。 |
| US-20 | 作为**普通用户**，我希望上传时看到真实进度百分比，以便知道还要等多久而不是一直"上传中"。 |
| US-21 | 作为**作者**，我希望同一内容短期内反复打开不会刷爆阅读量，以便阅读数真实可信。 |
| US-22 | 作为**管理员**，我希望广播通知能标已读，以便角标不会永远红着。 |
| US-23 | 作为**用户/管理员**，我希望撤回、删帖、发布失败后服务器不留无用文件，以便存储不浪费、隐私更干净。 |

---

## 4. UI 变更（点位列明）
- **UploadPreviewGrid / FileUploader**：上传中项加进度条（percent）；失败/重试态保留；删除已完成项后 storage 联动删除（无 UI 变化，行为增强）
- **PublishPage**：发布失败/被拦时 toast 增加「已清理本次上传文件」说明（可选）
- **ProfilePage 撤回**：撤回确认/toast 文案「已撤回，Skill 文件已移除，内容留档」（可选）
- **AdminPage notice tab**：广播已读按钮对广播生效（UI 不变）
- **DetailPage**：无 UI 变化（防刷是计数行为）

---

## 5. 待确认问题（默认值已给，可挑战）

| 编号 | 问题 | 影响 | 建议默认 |
|------|------|------|----------|
| Q1 | 测试环境方案：pages.smoke 配 **vitest jsdom + MemoryRouter 重写** vs 仅删失效用例？ | 冒烟覆盖 vs 工作量 | **jsdom + MemoryRouter 重写**（保留冒烟价值）；reducer.test 删除已移除 API 用例并对齐现有 action |
| Q2 | E2E 账号：脚本内**固定测试账号**（.env 配置）vs 每次随机注册新号？ | 可复跑性 vs 数据堆积 | **固定账号 + 时间戳标题**（可复跑、可重复执行）；账号密码放 .env 或脚本头注释 |
| Q3 | 上传进度实现：**XHR 直传 Storage + Authorization 头（A）** vs createSignedUploadUrl + PUT（B）？ | 实现量 + 规范度 | 推荐 **A**（少一次请求、直接可控）；若架构师顾虑签名/安全走 B |
| Q4 | 防刷窗口 N：**5 分钟**（可调）？ | 计数口径 | **5 分钟**；建议写成常量（前端 localStorage 与后端 interval 一致） |
| Q5 | anon 防刷：**前端 localStorage 标记** vs 传匿名标识服务端去重？ | 复杂度 + 效果 | **localStorage 标记（尽力而为）**：anon 无真实身份，服务端去重价值低且易伪造；authenticated 由服务端严格去重兜底 |
| Q6 | 撤回是否删 media：**media 保留（内容留档展示）+ files 删除** vs 全删？ | 留档体验 vs 清理彻底 | **media 保留、files 删除**（"撤回=资源下线、内容留档"语义清晰）；若用户希望彻底清理可选全删 |
| Q7 | 广播已读：**补 RLS 让管理员可标广播已读** vs 广播永不标已读（角标只对未读新广播）？ | 一致性 vs 少改一处 | **补 RLS**（与"本人已读"语义一致，管理员能管理自己的后台角标） |
| Q8 | 迁移 0009：一次包含 view_dedup + record_view 改造 + 广播 RLS？ | 迁移组织 | **一个幂等迁移文件**（团队 review 一次过） |

---

> 备注：本 PRD 只覆盖产品侧结论（变更摘要、需求池、用户故事、UI 变更点、待确认）。**vitest 配置细节、E2E 脚本实现、XHR 上传方案、view_dedup DDL/RLS、storage 联动删除具体路径反解、任务拆分由架构师/工程师输出**，本文不做技术决策。
