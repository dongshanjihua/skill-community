# Skill 内享 · v2.6 增量 PRD（全修轮 · 四专家审查后 13 条清单）

> 文档角色：产品经理（许清楚 / Alice）
> 适用阶段：v2.6 增量（**基于 v2.5 已上线状态**，只描述本轮变更）
> 阅读对象：主理人、架构师、开发、QA
> 关联：`PRD-v2.5-2026-08-12.md`（上轮 PRD 基线）、`ARCH-v2.5-2026-08-12.md`（上轮架构基线）、四专家审查汇总（本轮问题来源）
> 目标：13 条全修不留 —— P0 Bug 清零、P1 体验补齐、P2 打磨收敛。本轮**无新功能**，全部为修复/增强。
> 优先级映射：**审查 P0（Bug）→ 需求池 P0；P1（体验）→ 需求池 P1；P2（打磨）→ 需求池 P2**

---

## 1. 变更摘要

| 编号 | 项 | 现状（v2.5） | 本轮（v2.6） | 池 |
|------|----|------|------|:---:|
| REQ-V26-01 | setRole 幽灵调用崩溃 | `AdminPage.jsx` 解构 `setRole` 但 `AppContext.jsx` 从未提供，离线演示态点击「切换为管理员」→ `undefined is not a function` 崩溃 | `AppContext` 补充 `setRole` 函数（dispatch `SET_ROLE`）；`AdminPage` 调用点不变 | **P0** |
| REQ-V26-02 | 下载链接 XSS 风险 | `DetailPage.jsx` `<Button component="a" href={post.acquire.file.url}>` 无协议白名单，DB 注入 `javascript:` 构成存储型 XSS | `href` 经 `safeUrl()` 校验：仅放行 `https?://` 和 `/` 开头的相对路径；其余降级为 `#` + toast 告警 | **P0** |
| REQ-V26-03 | 发布第3步纯确认页无编辑 | 第3步只展示 PublishAcquireSection + 标签 + 预览，发现错误只能「上一步」退回 | 将第3步内容（获取区 + 标签 + 预览 + 确认提交）合并到第2步底部作为「确认区」；步数 3→2，第1步（类型选择）不变 | P1 |
| REQ-V26-04 | 审核状态对发布者不可见 | 帖子提交后去向不明：ProfilePage「我的发布」有状态标签但无集中追踪入口；用户可能重复提交 | ProfilePage「我的发布」tab 顶部新增状态筛选条（全部/审核中/已通过/已拒绝/已下架/已撤回），默认「全部」；NotificationMenu 通知点击后导航到对应帖子（如已存在 `related_post_id`） | P1 |
| REQ-V26-05 | 通知缺直达链接 | NotificationMenu / AdminPage 通知点击只标已读，不导航到帖子；用户需手动搜索 | 通知数据结构前端扩展 `related_post_id` 字段；NotificationMenu 点击通知 → 标已读 + 导航到 `/post/:id`（有 related_post_id 时）；无 related_post_id 的通知（如系统广播）仅标已读不导航 | P1 |
| REQ-V26-06 | RLS 错误原文直泄 | `toggleFavorite` / `addComment` / `ratePost` 失败 toast 拼接原始英文报错（如 "new row violates row-level security policy…"） | 新增 `src/utils/friendlyError.js`：映射常见 RLS/Supabase 错误码到中文友好文案；`AppContext` 中所有写操作的 toast 改用 `friendlyMessage(res.error)` 兜底 | P1 |
| REQ-V26-07 | 撤回后文件清理 partial failure | `handleWithdraw`：RPC 成功但 `clearAcquireFile` 失败时前端已 dispatch WITHDRAW_POST，数据库残留 file 引用 | 方案：`withdrawPost` RPC 返回后，`clearAcquireFile` 成功再 dispatch WITHDRAW_POST；失败则 toast 告警「撤回成功但文件清理失败，请联系管理员」+ **不 dispatch 本地撤回**（下次刷新从真库恢复准确状态） | P1 |
| REQ-V26-08 | 审核成功但审计通知写入失败 | `moderatePost` 返回 `warn` 时本地已 dispatch MODERATE；刷新丢失审计 | `handleModerate`：若 `res.warn` 存在 → 不 dispatch MODERATE，toast warning「审核已生效，但审计记录写入失败，请刷新后核对」；用户刷新后从真库拿回准确状态（帖子状态已变更、审计记录缺失可接受，已 toast 告知） | P1 |
| REQ-V26-09 | 侧栏安全提示应归位 | `HomeSidebar.jsx`「安全与边界提示」放在黄金侧栏位制造焦虑 | 从侧栏移除；放入全局页脚（`src/components/Footer.jsx` 新建）作为低调文本链接「社区安全与边界说明」（点击展开或跳独立页）；或放入首页信息流底部作为免责卡片 | P2 |
| REQ-V26-10 | 三个内容入口定位模糊 | 首页精选/首页最新/发现页筛选互相打架 | 每个入口加一行简短说明：**精选**=「人工精选 + 评分加权，每周更新」、**最新**=「按发布时间倒序，最近沉淀」、**发现页**=「按分类/关键词搜索与筛选」；文案放在区块标题下方作为 `sub` 说明文字 | P2 |
| REQ-V26-11 | 底部导航无 aria-label | `BottomNav.jsx` 5 个 tab `<button>` 均缺 `aria-label`，屏幕阅读器读空按钮 | 每个 tab 按钮加 `aria-label={tab.label}`（发布大按钮 `aria-label="发布分享"`） | P2 |
| REQ-V26-12 | Logo 无 aria-label | `TopNav.jsx` 左上角「享」Logo `<button>` 无 `aria-label` | 加 `aria-label="回到首页"` | P2 |
| REQ-V26-13 | 正文阅读型页面应≥15px | Notion 基准对比：DetailPage 正文已是 15px ✅；但 PublishPage 预览区要点列表 13px、ProfilePage 评价/评分卡片正文 14px（`text-sm`）、PostCard 摘要 14px 偏小 | PublishPage 预览区要点 `text-[13px]`→`text-[15px]`；ProfilePage 评价卡片正文 `text-sm`→`text-[15px]`；PostCard 摘要 `text-sm`→`text-[15px]`（三条线统一）；**豁免**：评论列表保持 `text-sm`（社交互动区，非正文阅读）；元信息（时间/作者/标签）保持 12px | P2 |

---

## 2. 产品定义

### 2.1 Product Goals（正交）

1. **Bug 清零**：崩溃与安全漏洞全部修复 —— 离线演示态不崩、XSS 入口封堵。
2. **体验可信**：用户能看见自己帖子的审核进度、通知可直达帖子、错误提示说人话、撤回不回退到脏状态。
3. **打磨收敛**：发布流程减步、侧栏去焦虑、无障碍补齐、正文字号对齐行业基准。

### 2.2 User Stories（增量，承接 v2.5 的 US-32 之后）

| 编号 | 用户故事 |
|------|----------|
| US-33 | 作为**离线演示用户**，我希望点击「切换为管理员」不会页面崩溃，以便正常体验管理功能。 |
| US-34 | 作为**安全敏感的运维同事**，我希望下载链接不会被 XSS 利用，以便社区不成为攻击跳板。 |
| US-35 | 作为**发布者**，我希望在第2步就能预览并确认发布，以便发现错误时不用反复前进后退。 |
| US-36 | 作为**发布者**，我希望在个人中心一眼看到所有帖子的审核状态，以便知道哪些在审核中、哪些被打回。 |
| US-37 | 作为**收到通知的用户**，我希望点击通知直接跳到对应帖子，以便快速查看上下文。 |
| US-38 | 作为**普通用户**，我希望操作失败时看到中文提示而非英文技术错误，以便理解发生了什么。 |
| US-39 | 作为**撤回内容的用户**，我希望文件清理失败时有明确提示且状态不乱，以便不会遗留脏数据。 |
| US-40 | 作为**管理员**，我希望审核操作即使审计写入失败也不丢本地状态，以便刷新后数据一致。 |
| US-41 | 作为**新同事**，我希望侧栏不出现安全警告制造焦虑，以便第一印象是友好而非戒备。 |
| US-42 | 作为**浏览者**，我希望首页三个内容入口有明确区别说明，以便快速找到想要的内容。 |
| US-43 | 作为**使用屏幕阅读器的同事**，我希望底部导航和 Logo 有正确的标签，以便理解按钮用途。 |
| US-44 | 作为**长时间阅读的同事**，我希望正文不小于 15px，以便与 Notion/语雀等工具阅读体验对齐。 |

---

## 3. 需求池

> 通用验收继承 v2.5：① 离线演示态保持原行为；② 真库模式失败 toast + 本地不动；③ 写操作统一 `{ok, error?}`；④ 测试 `npx vitest run --no-file-parallelism` 全绿。

### —— P0（必须修）——

### REQ-V26-01 setRole 幽灵调用崩溃
| 项 | 内容 |
|----|------|
| 用户故事 | US-33 |
| 场景 | `AdminPage.jsx` 第 69 行 `const { ..., setRole, ... } = useApp()` 解构了 `setRole`，但 `AppContext.jsx` 的 `useMemo value` 对象中从未包含 `setRole`。离线演示态下，非管理员用户点击「切换为管理员（演示）」（第 98 行）或管理员点击「切回普通用户」（第 272 行）触发 `setRole('admin')` / `setRole('user')` → `undefined is not a function` 崩溃。 |
| 方案 | ① `AppContext.jsx` 新增 `setRole` 回调：`const setRole = useCallback((role) => { dispatch({ type: 'SET_ROLE', role }); }, []);`；② `reducer.js` 新增/确认 `SET_ROLE` action：`state.auth.role = action.role`（仅离线演示态使用，真库模式 role 由 useAuth 提供）；③ `useMemo value` 对象中增加 `setRole`；④ 不影响真库模式（真库下 role 来自 Supabase 会话，`SET_ROLE` 不会被调用） |
| 验收 | 离线演示态：非管理员进入 `/admin` → 点击「切换为管理员（演示）」→ 角色切换为 admin，页面刷新为管理后台视图，不崩溃；管理员点击「切回普通用户」→ 角色切回 user，显示无权限页面；真库模式：登录态正常，role 不受影响 |

### REQ-V26-02 下载链接 XSS 风险
| 项 | 内容 |
|----|------|
| 用户故事 | US-34 |
| 场景 | `DetailPage.jsx` 第 297 行 `<Button component="a" href={post.acquire.file.url}>` 直接将 DB 中的 URL 放入 `<a href>`。如果数据库中 `acquire.file.url` 被注入 `javascript:alert(document.cookie)`，点击下载按钮即执行恶意脚本（存储型 XSS）。 |
| 方案 | ① 新增 `src/utils/safeUrl.js`：`export function safeUrl(url) { if (!url || typeof url !== 'string') return '#'; if (/^(https?:\\/\\/|\\/)/.test(url)) return url; return '#'; }`（仅放行 http/https 协议和 `/` 开头的相对路径）；② `DetailPage.jsx` 下载按钮 `href={safeUrl(post.acquire.file.url)}`；③ 若 `safeUrl` 返回 `#`，额外设置 `onClick` 拦截并 toast「无法打开不安全的下载链接」；④ 排查全站其他 `<a href>` 直接使用动态数据的位置（`grep 'href={' / 'href={.*\\.url' / 'href={.*\\.link'`），同样加固 |
| 验收 | 正常 https URL → 可下载；`javascript:alert(1)` → href 降级为 `#`，点击不执行脚本 + toast 告警；相对路径 `/files/xxx` → 可正常打开；空值/非字符串 → href 降级为 `#`；全站无其他动态 URL 直入 href 的遗漏点 |

---

### —— P1（必须修）——

### REQ-V26-03 发布流程 3→2 步（第3步确认区并入第2步底部）
| 项 | 内容 |
|----|------|
| 用户故事 | US-35 |
| 场景 | `PublishPage.jsx` 当前 3 步：类型选择 → 基本信息(表单) → 确认(预览+获取区+标签，无编辑能力)。第 3 步纯只读，发现错误只能「上一步」逐级退回。 |
| 方案 | ① 移除 step 3，将原 step 3 内容作为「确认与发布区」放在 step 2 表单底部：PublishAcquireSection → 标签字段 → 发布预览卡片 → 「确认发布」按钮；② 步骤指示器 `STEPS` 改为 `[{n:1,label:'选择发布类型'},{n:2,label:'填写并确认'}]`；③ 原步骤导航按钮「下一步」改为「确认发布」（直接提交），去掉顶栏「发布」主操作（避免双按钮困惑），顶栏只保留「返回」+ 标题；④ 校验逻辑不变（必填 + 敏感词 + uploadBusy），统一在点击「确认发布」时触发 |
| 验收 | 选择类型后进入第 2 步 → 填写表单 → 下方即见获取区/标签/预览 → 底部「确认发布」按钮；点击按钮校验通过直接提交，失败 toast 保留表单；可在同一页编辑任意字段并实时看到预览更新；离线演示态与真库模式行为一致 |

### REQ-V26-04 审核状态对发布者可见（集中追踪）
| 项 | 内容 |
|----|------|
| 用户故事 | US-36 |
| 场景 | `ProfilePage.jsx`「我的发布」tab 已展示帖子+StatusChip，但无筛选能力。用户帖子审核中/被打回后，无集中入口查看状态流转，可能导致重复提交。 |
| 方案 | ① ProfilePage「我的发布」tab 顶部新增状态筛选条（MUI Tabs 或 button group）：`全部` / `审核中`(pending-review) / `已通过`(normal) / `已拒绝`(rejected) / `已下架`(taken-down) / `已撤回`(removed)，默认「全部」；② 筛选条仅「我的发布」tab 显示（收藏/评价/评分/草稿不需要）；③ 筛选条显示各状态计数（如「审核中 2」）；④ 空态文案按筛选状态差异化（如审核中空态：「没有正在审核的内容，去发布一条吧」） |
| 验收 | 切换到「我的发布」→ 顶部出现状态筛选条；点击「审核中」→ 仅显示 pending-review 帖子（含计数）；各状态切换正确过滤；计数准确；离线演示态筛选同样生效 |

### REQ-V26-05 通知缺直达链接
| 项 | 内容 |
|----|------|
| 用户故事 | US-37 |
| 场景 | `NotificationMenu.jsx` 通知点击只调 `handleMarkRead`，不导航。v2.5 迁移已为 notifications 表增加 `related_post_id` 列（含收藏通知），但前端未使用。 |
| 方案 | ① `src/data/repository.js` `fetchNotifications` 映射时透传 `related_post_id` 到前端通知对象（字段名 `relatedPostId`）；② `NotificationMenu.jsx` 通知点击改为：先 `handleMarkRead(id)` → 若 `n.relatedPostId` 存在则 `navigate('/post/' + n.relatedPostId)` 并关闭 Popover；若不存在则仅标已读；③ `src/state/reducer.js` `HYDRATE` 映射通知时透传 `relatedPostId`；④ AdminPage 通知 tab 同理：点击通知 → 标已读 + 跳帖子（管理员同样受益） |
| 验收 | 收藏通知（type='favorite'）点击 → 标已读 + 跳对应帖子详情；审核通知（type='review'）如有 related_post_id 同样跳转；无 related_post_id 的通知仅标已读不跳转；跳转后 Popover 关闭 |

### REQ-V26-06 RLS 错误原文直泄（friendlyMessage 兜底）
| 项 | 内容 |
|----|------|
| 用户故事 | US-38 |
| 场景 | `AppContext.jsx` 中 `toggleFavorite`(L113)、`ratePost`(L132)、`addComment`(L155) 失败 toast 拼接原始英文错误。真库 RLS 拒绝时 `res.error` 可能是 "new row violates row-level security policy for table \"favorites\"" 等裸英文。 |
| 方案 | ① 新增 `src/utils/friendlyError.js`：`export function friendlyMessage(error) { if (!error) return '未知错误'; const msg = String(error); if (/row-level security/i.test(msg)) return '权限不足，请确认已登录且有操作权限'; if (/duplicate key/i.test(msg)) return '操作重复，请勿重复提交'; if (/JWT|token|expired/i.test(msg)) return '登录已过期，请重新登录'; if (/network|fetch|timeout/i.test(msg)) return '网络异常，请检查连接后重试'; if (/sensitive/i.test(msg)) return msg; return '操作失败，请稍后重试'; }`；② `AppContext.jsx` 所有 `showToast('操作失败…' + res.error, 'error')` 改为 `showToast(friendlyMessage(res.error), 'error')`——只显示翻译后的文案，不拼接原文；③ 原文仍通过 `console.warn` 输出供调试；④ 同理 `AdminPage.jsx` `handleModerate` / `handleDelete` / 通知已读 / 敏感词增删的错误 toast 也改用 `friendlyMessage` |
| 验收 | RLS 拒绝 → Toast「权限不足，请确认已登录且有操作权限」；重复收藏 → Toast「操作重复，请勿重复提交」；网络断开 → Toast「网络异常，请检查连接后重试」；其他未知错误 → Toast「操作失败，请稍后重试」；原文不再出现在用户可见 toast 中 |

### REQ-V26-07 撤回后文件清理 partial failure
| 项 | 内容 |
|----|------|
| 用户故事 | US-39 |
| 场景 | `ProfilePage.jsx` `handleWithdraw`(L56-75)：`withdrawPost` RPC 成功后 → `removeUploadedFiles` + `clearAcquireFile`。若 RPC 成功但 `clearAcquireFile` 失败，前端已 dispatch WITHDRAW_POST，数据库残留 `acquire.file` 引用。 |
| 方案 | 改为：① `withdrawPost` RPC 成功 → ② 调 `clearAcquireFile(postId)` → ③ 成功才 dispatch WITHDRAW_POST + `removeUploadedFiles`（best-effort，删文件失败不阻断状态更新）；④ `clearAcquireFile` 失败 → toast「撤回成功，但 Skill 文件清理失败，请联系管理员手动处理」+ **不 dispatch WITHDRAW_POST**（下次刷新从真库恢复准确状态）；⑤ `removeUploadedFiles` 失败不阻断（文件删不掉不会造成数据不一致，只影响 storage 空间） |
| 验收 | RPC 成功 + 清理成功 → 正常撤回，帖子状态 removed；cleanAcquireFile 失败 → toast 告警 + 本地状态不变 + 刷新后帖子仍为原状态；离线演示态行为不变（直接 dispatch WITHDRAW_POST） |

### REQ-V26-08 审核成功但审计通知写入失败
| 项 | 内容 |
|----|------|
| 用户故事 | US-40 |
| 场景 | `AdminPage.jsx` `handleModerate`(L128-146)：`moderatePost` 返回 `{ok:true, warn:'审计或通知写入失败'}` 时，前端仍 dispatch MODERATE 并仅 toast warning。刷新后帖子状态已变更但审计日志缺失——数据不一致。 |
| 方案 | ① `handleModerate`：若 `res.warn` 存在 → 不 dispatch MODERATE，toast warning「审核已生效，但审计记录写入失败，请刷新页面后核对」；② 用户刷新后：帖子状态从真库拉回（审核后的新状态），审计日志中缺少本条记录可接受（已 toast 告知用户）；③ 离线演示态行为不变（直接 dispatch MODERATE）；④ 此方案优先保证「审核操作的真库状态与本地状态一致」——宁可本地延迟同步，也不造成刷新后丢失 |
| 验收 | 正常审核 → 正常 dispatch + 列表更新；审计写入失败 → 不 dispatch + toast warning + 列表保持原状 + 刷新后帖子状态已更新（真库已生效）；管理员不会看到「审核通过但刷新后帖子回到待审」的情况 |

---

### —— P2（打磨）——

### REQ-V26-09 侧栏安全提示归位
| 项 | 内容 |
|----|------|
| 用户故事 | US-41 |
| 场景 | `HomeSidebar.jsx`「安全与边界提示」放在侧栏「更多」折叠区，内容为社区免责声明，在黄金位置制造不必要的焦虑感。 |
| 方案 | ① 从 `HomeSidebar` 完全移除「安全与边界提示」卡片及 `HOME_SAFETY_NOTE` 引用（`HOME_SAFETY_NOTE` 常量保留，不删）；② 新建 `src/components/Footer.jsx`：页面底部通栏，包含「Skill 内享 · 内部社区」+ 版本号 + 「社区安全与边界说明」（点击展开 Popover/Dialog 展示 `HOME_SAFETY_NOTE` 内容）；③ `App.jsx` 在 `<Outlet />` 之后渲染 `<Footer />`；④ 侧栏 `moreOpen` 逻辑简化（原本 4 卡→3 卡：Top10 + 推荐 + 热门标签，去掉安全提示折叠逻辑） |
| 验收 | 首页侧栏不再出现安全提示；页面底部出现 Footer 含「社区安全与边界说明」链接；点击链接展开完整安全说明；Footer 在移动端/桌面端均正常显示；不影响其他页面布局 |

### REQ-V26-10 三个内容入口定位明确
| 项 | 内容 |
|----|------|
| 用户故事 | US-42 |
| 场景 | 首页「本周精选」与「最新沉淀」、发现页筛选三个入口无区别说明，新用户困惑。 |
| 方案 | ① 首页「本周精选」标题下方加一行 `sub` 说明：`text-[13px]`「人工精选 + 评分加权，每周一更新」；② 首页「最新沉淀」标题下方加说明：「按发布时间倒序，最近 30 天内的新内容」；③ 发现页（`DiscoverPage.jsx`）顶部筛选区上方或搜索框 placeholder 改为：「按分类 / 关键词搜索与筛选全部已上架内容」；④ 三处文案风格统一、简短（≤20 字），不增加额外高度 |
| 验收 | 首页精选/最新区域各有一行灰色说明文字；发现页搜索/筛选区有入口定位说明；文案不造成布局偏移或截断 |

### REQ-V26-11 底部导航 aria-label
| 项 | 内容 |
|----|------|
| 用户故事 | US-43 |
| 场景 | `BottomNav.jsx` 5 个 `<button>`（首页/发现/发布/我的/更多）均无 `aria-label`，屏幕阅读器读出空按钮。 |
| 方案 | 每个 tab 按钮加 `aria-label={tab.label}`：首页→`"首页"`、发现→`"发现"`、发布→`"发布分享"`、我的→`"我的"`、更多→`"更多选项"` |
| 验收 | 屏幕阅读器模式下每个按钮读出对应 label；不影响视觉样式和点击行为 |

### REQ-V26-12 Logo aria-label
| 项 | 内容 |
|----|------|
| 用户故事 | US-43 |
| 场景 | `TopNav.jsx` 第 81 行 `<button type="button" onClick={() => navigate('/')}>` 左上角「享」Logo 按钮无 `aria-label`。 |
| 方案 | 加 `aria-label="回到首页"` |
| 验收 | 屏幕阅读器读出「回到首页」按钮；点击行为不变 |

### REQ-V26-13 正文阅读型页面 ≥15px
| 项 | 内容 |
|----|------|
| 用户故事 | US-44 |
| 场景 | `DetailPage.jsx` 正文已是 15px ✅。但 `PublishPage.jsx` 预览区要点 `text-[13px]`、`ProfilePage.jsx` 评价/评分卡片正文 `text-sm`(14px)、`PostCard.jsx` 摘要 `text-sm`(14px) 偏小。 |
| 方案 | 三条线统一上提：① `PublishPage.jsx` 预览区要点列表 `text-[13px]`→`text-[15px]`；② `ProfilePage.jsx` 评价卡片正文 `text-sm leading-6`→`text-[15px] leading-7`，评分卡片标题保持 `text-sm`（非正文阅读）；③ `PostCard.jsx` 摘要 `text-sm`→`text-[15px]`；④ 豁免：评论列表（`DetailPage.jsx` 评论区）保持 `text-sm` —— 社交互动短文本，非长文阅读；元信息（时间/作者/dept/标签）保持 12px；⑤ 同步检查 `DiscoverPage.jsx` 中 PostCard 摘要同样受益于③ |
| 验收 | 发布预览区要点 15px；ProfilePage 评价正文 15px；PostCard 卡片摘要 15px；评论列表保持 14px；1280px 下无溢出换行乱；全文 grep 无阅读型正文 13px 残留（12px 元信息/豁免项除外） |

---

## 4. UI 变更点

- **TopNav**：Logo「享」按钮加 `aria-label="回到首页"`
- **BottomNav**：5 个 tab 按钮各加 `aria-label`
- **HomePage**：精选/最新区块各加一行入口说明文案
- **HomeSidebar**：移除「安全与边界提示」卡片；「更多」折叠区只保留「热门标签」
- **DetailPage**：下载按钮 href 经 `safeUrl()` 白名单校验
- **PublishPage**：步数 3→2；第2步底部新增确认区（获取区+标签+预览+确认发布按钮）；顶栏去掉「发布」主操作；步骤指示器更新
- **ProfilePage**：「我的发布」tab 顶部新增状态筛选条；评价卡片正文 14→15px
- **PostCard**：摘要文字 14→15px
- **AdminPage**：审核失败 warn 时不 dispatch MODERATE；所有错误 toast 经 `friendlyMessage`
- **NotificationMenu**：通知点击 → 标已读 + 跳帖子（有 `relatedPostId` 时）
- **AppContext**：新增 `setRole` 回调；所有写操作错误 toast 经 `friendlyMessage`
- **新组件 `Footer.jsx`**：页面底部通栏，含安全说明入口
- **新工具 `friendlyError.js`**：RLS/Supabase 错误码中文映射
- **新工具 `safeUrl.js`**：URL 协议白名单校验

---

## 5. 待确认问题

> 说明：以下均给出默认值，可直接实施。若有偏离请在方案评审时回传。

| 编号 | 问题 | 影响 | 建议默认（可挑战） |
|------|------|------|----------|
| Q1 | REQ-V26-03 发布 3→2 步后，顶栏「发布」按钮是否保留？ | 交互一致性 | **去掉**。第2步底部已有「确认发布」按钮，顶栏再保留会双按钮困惑。顶栏只保留「返回」+ 标题「发布分享」 |
| Q2 | REQ-V26-07 `clearAcquireFile` 失败后，`removeUploadedFiles` 是否仍需执行？ | 存储空间 | **仍需执行**（best-effort）。storage 文件删不掉不造成数据不一致，但 `acquire.file` DB 引用没清掉才是脏数据。所以 `removeUploadedFiles` 失败不阻断 dispatch，`clearAcquireFile` 失败才阻断 |
| Q3 | REQ-V26-08 审核 warn 不 dispatch 意味着管理员要点两次（刷新后再审一次）？ | 操作体验 | **是**。但「审核生效但审计缺失」比「多操作一次」更严重——审计不可恢复。toast 明确指引「请刷新后核对」，管理员刷新即见最新状态 |
| Q4 | REQ-V26-09 Footer 安全说明用 Popover 还是独立页面？ | 实现量 | **Popover/Dialog 展开**（轻量）。内容仅一段 `HOME_SAFETY_NOTE`，不值得独立路由 |
| Q5 | REQ-V26-10 发现页入口说明放在哪里？ | 布局 | 放在搜索栏下方、筛选区上方，作为一行 `sub` 说明，或在搜索框 `placeholder` 中体现。**建议：搜索框 placeholder**「按分类 / 关键词搜索与筛选全部已上架内容」 |
| Q6 | REQ-V26-13 PostCard 摘要从 14→15px 是否影响卡片高度？ | 布局 | 预计单行增高约 1-2px，PostCard 本身高度弹性设计，不会溢出或截断。`line-clamp-2` 或 `line-clamp-3` 限制行数不变 |

---

> 备注：本轮**无新增迁移**（无 schema 变更）。所有改动为前端修复/增强。`friendlyError.js` 和 `safeUrl.js` 为纯工具函数，不影响数据流。Footer 组件的安全说明内容复用现有 `HOME_SAFETY_NOTE` 常量。
