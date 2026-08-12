# Skill 内享 · v2.6 增量 · 系统设计与任务分解（全修轮 13 条）

> 文档角色：架构师（高见远 / Bob）
> 适用阶段：v2.6 增量（**基于 v2.5 已上线状态**，最小变更原则）
> 阅读对象：主理人、PM、工程师、QA
> 关联：`PRD-v2.6-2026-08-12.md`（本轮需求 13 条 REQ）、`ARCH-v2.5-2026-08-12.md`（上轮架构基线）
> 技术栈（沿用）：Vite + React 18 + MUI + Tailwind CSS + Supabase（纯前端 SPA；本轮无后端变更）
> 基线：测试 114/0；⚠️ 全量跑 vitest 必须加 `--no-file-parallelism`
> 本轮定位：**全修轮 —— P0 Bug 清零、P1 体验补齐、P2 打磨收敛。全部为纯前端修复/增强，无新增迁移、无新增依赖包。**

---

## 0. 变更总览（13 条 REQ × 实现策略）

| REQ | 优先级 | 一句话方案 | 改动层次 | 涉及任务 |
|-----|:---:|------|------|:---:|
| REQ-V26-01 | P0 | AppContext 补充 `setRole`（dispatch SET_ROLE）+ reducer 新增 SET_ROLE case | 状态层 | T01 / T02 |
| REQ-V26-02 | P0 | 新增 `safeUrl.js`（协议白名单 https?:// 和 `/`），DetailPage 下载 href 经 safeUrl 过滤 | 工具 + 详情页 | T01 / T03 |
| REQ-V26-03 | P1 | PublishPage 步数 3→2：确认区合并到第 2 步底部，去掉顶栏「发布」按钮 | 发布页 | T04 |
| REQ-V26-04 | P1 | ProfilePage「我的发布」tab 顶部新增状态筛选条（全部/审核中/已通过/已拒绝/已下架/已撤回） | 个人页 | T04 |
| REQ-V26-05 | P1 | NotificationMenu + AdminPage 通知点击 → 标已读 + 跳帖子；repository 透传 relatedPostId | 通知 + 数据层 | T01 / T02 |
| REQ-V26-06 | P1 | 新增 `friendlyError.js`（英文错误→中文映射）；AppContext/AdminPage/NotificationMenu/ProfilePage 所有 toast 经 friendlyMessage | 工具 + 全局 | T01 / T02 / T04 |
| REQ-V26-07 | P1 | ProfilePage handleWithdraw：clearAcquireFile 失败 → 不 dispatch + toast 告警 | 个人页 | T04 |
| REQ-V26-08 | P1 | AdminPage handleModerate：res.warn 存在时不 dispatch MODERATE + toast 指引刷新 | 管理台 | T02 |
| REQ-V26-09 | P2 | 新建 Footer.jsx（Dialog/Popover 展示安全说明）；HomeSidebar 移除安全提示卡片 | 组件 | T01 / T04 / T05 |
| REQ-V26-10 | P2 | 首页精选/最新/发现页各加一行入口说明文案 | 首页 + 发现页 | T05 |
| REQ-V26-11 | P2 | BottomNav 5 个 tab 按钮各加 aria-label | 底部导航 | T03 |
| REQ-V26-12 | P2 | TopNav Logo「享」按钮加 aria-label="回到首页" | 顶部导航 | T03 |
| REQ-V26-13 | P2 | PublishPage 预览要点 / ProfilePage 评价正文 / PostCard 摘要 字号统一→15px | 多文件 | T03 / T04 |

**核心设计取舍（与 PRD 6 个待确认的默认值一致，无偏离）**：
1. Q1 → 发布顶栏去掉「发布」按钮，仅保留「返回」+ 标题 → **采纳**
2. Q2 → clearAcquireFile 失败后 removeUploadedFiles 仍需执行（best-effort）→ **采纳**
3. Q3 → 审核 warn 不 dispatch → 管理员刷新即见最新状态 → **采纳**
4. Q4 → Footer 安全说明用 Popover/Dialog 展开 → **采纳**
5. Q5 → 发现页入口说明放搜索框 placeholder → **采纳**
6. Q6 → PostCard 摘要 14→15px 不影响卡片高度（弹性设计 + line-clamp 不变）→ **采纳**

---

## 1. 实现方案 + 变更清单（逐条 REQ）

### REQ-V26-01 setRole 幽灵调用崩溃（P0）

| 位置 | 现状（v2.5） | 改动 |
|------|------|------|
| `src/state/AppContext.jsx` L22-30 | 无 `setRole` 回调 | 新增 `const setRole = useCallback((role) => { dispatch({ type: 'SET_ROLE', role }); }, []);` |
| `src/state/AppContext.jsx` L165-180 | `useMemo value` 缺少 `setRole` | 对象中增加 `setRole` |
| `src/state/reducer.js` L54-360 | 无 `SET_ROLE` case | 新增 case：`return { ...state, auth: { ...state.auth, role: action.role } };` |
| `src/pages/AdminPage.jsx` L69 | `const { ..., setRole, ... } = useApp()` | 解构不变（T01 补完后自动生效）；离线演示态「切换为管理员」/「切回普通用户」正常调用 |

- **验收对齐**：离线演示态点击「切换为管理员（演示）」→ 角色切换为 admin，页面刷新为管理后台视图，不崩溃；点击「切回普通用户」→ 角色切回 user；真库模式不受影响（SET_ROLE 不会被调用）。

### REQ-V26-02 下载链接 XSS 风险（P0）

| 位置 | 现状（v2.5） | 改动 |
|------|------|------|
| **新增** `src/utils/safeUrl.js` | — | 新建文件：`export function safeUrl(url) { if (!url \|\| typeof url !== 'string') return '#'; if (/^(https?:\\/\\/|\\/)/.test(url)) return url; return '#'; }` |
| `src/pages/DetailPage.jsx` L297 | `<Button component="a" href={post.acquire.file.url}>` | 改为 `href={safeUrl(post.acquire.file.url)}`；若 safeUrl 返回 `#`，`onClick` 拦截 + toast「无法打开不安全的下载链接」 |

- **全站排查**（`grep -n 'href={' src/ --include='*.jsx'`）：仅 DetailPage L297 一处动态 URL 直入 href；其他 `href` 均为静态路由（如 `navigate('/')`、`onClick`）。无需额外加固。
- **验收对齐**：正常 https URL 可下载；`javascript:alert(1)` → href 降级 `#` + toast 告警；相对路径 `/files/xxx` 可正常打开；空值/非字符串降级 `#`。

### REQ-V26-03 发布流程 3→2 步（P1）

| 位置 | 现状（v2.5） | 改动 |
|------|------|------|
| `src/pages/PublishPage.jsx` L41-45 | `STEPS = [{n:1,label:'选择发布类型'},{n:2,label:'基本信息'},{n:3,label:'确认'}]` | 改为 `[{n:1,label:'选择发布类型'},{n:2,label:'填写并确认'}]` |
| `src/pages/PublishPage.jsx` L288-308 | 顶栏「返回」+ 标题 + 「发布」按钮 | 「发布」按钮移除；顶栏仅保留「返回」+ 标题 |
| `src/pages/PublishPage.jsx` L439-527 | step===3 整块（获取区+标签+预览） | **整块移到 step===2 表单底部**（在敏感词检测面板之后、步骤导航之前），作为「确认与发布区」 |
| `src/pages/PublishPage.jsx` L529-562 | 步骤导航（上一步/存为草稿/下一步/确认提示） | 「下一步」按钮改为「确认发布」（直接调用 handleSubmit）；去掉 step<3 条件分支；去掉「确认无误后，点击右上角发布」提示 |
| `src/pages/PublishPage.jsx` L242-250 | `handlePrimary`（顶栏发布） | 删除该函数（顶栏发布按钮已移除） |
| `src/pages/PublishPage.jsx` L130-143 | `handleBack`：step>1 回退 | 改为 step===2 时回退到 step 1，step===1 时退出发布页 |

- **校验逻辑不变**：必填 + 敏感词 + uploadBusy 统一在「确认发布」时触发。
- **验收对齐**：步数指示器显示「1.选择发布类型 → 2.填写并确认」；Step 2 底部可见获取区+标签+预览+确认发布按钮；点击确认发布校验通过直接提交；离线演示态与真库模式行为一致。

### REQ-V26-04 审核状态对发布者可见（P1）

| 位置 | 现状（v2.5） | 改动 |
|------|------|------|
| `src/pages/ProfilePage.jsx` L148-163 | `renderTabContent` tab==='posts' 仅 `renderPostGrid(myPosts, true)` | 在 PostCard grid 上方新增状态筛选条：MUI Tabs 或 button group，选项 `全部`/`审核中`/`已通过`/`已拒绝`/`已下架`/`已撤回`；默认「全部」 |
| `src/pages/ProfilePage.jsx` L89 | `myPosts` 过滤 `status !== 'removed'` | 新增 `const [postFilter, setPostFilter] = useState('all')`；按 `postFilter` 二次过滤 myPosts；各状态计数实时计算 |
| `src/pages/ProfilePage.jsx` L152-162 | 空态文案固定 | 按筛选状态差异化：审核中空态「没有正在审核的内容，去发布一条吧」、已拒绝空态「没有被拒绝的内容」等 |

- 筛选条仅「我的发布」tab 显示（`tab === 'posts'` 时渲染）。
- **验收对齐**：切换到「我的发布」→ 顶部出现状态筛选条；各状态筛选正确过滤；计数准确；离线演示态筛选同样生效。

### REQ-V26-05 通知缺直达链接（P1）

| 位置 | 现状（v2.5） | 改动 |
|------|------|------|
| `src/data/repository.js` L236-253 | `fetchNotifications` map 仅提取 `id/at/type/title/desc/unread` | 增加 `relatedPostId: row.related_post_id ?? null` |
| `src/state/reducer.js` L337-357 | `HYDRATE` case 通知映射同 repository | 无需改动（`p.notifications` 直接从 repository 透传，已含 relatedPostId） |
| `src/components/NotificationMenu.jsx` L96-104 | 通知点击只调 `handleMarkRead(n.id)` | 改为：`handleMarkRead(n.id)` → 若 `n.relatedPostId` 存在 → `navigate('/post/' + n.relatedPostId)` + `handleClose()`；若不存在仅标已读 |
| `src/pages/AdminPage.jsx` L504-531 | 通知 tab 点击只调 `handleMarkRead(n.id)` | 同理：`handleMarkRead(n.id)` → 若 `n.relatedPostId` → `navigate('/post/' + n.relatedPostId)` |
| NotificationMenu | 需要 `useNavigate` | 新增 `import { useNavigate } from 'react-router-dom'`；`const navigate = useNavigate()` |

- 引入 `handleClose` 在跳转前关闭 Popover（NotificationMenu 已有）。
- **验收对齐**：收藏通知（type='favorite'）点击 → 标已读 + 跳对应帖子详情；无 relatedPostId 的通知仅标已读不跳转；跳转后 Popover 关闭；AdminPage 通知 tab 同理。

### REQ-V26-06 RLS 错误原文直泄（P1）

| 位置 | 现状（v2.5） | 改动 |
|------|------|------|
| **新增** `src/utils/friendlyError.js` | — | `export function friendlyMessage(error) { ... }` —— 映射 RLS/Supabase 常见错误码到中文 |
| `src/state/AppContext.jsx` L113 | `showToast('操作失败，未写入服务器：' + (res.error \|\| '未知错误'), 'error')` | → `showToast(friendlyMessage(res.error), 'error')`（toggleFavorite） |
| `src/state/AppContext.jsx` L132 | 同上（ratePost） | → `showToast(friendlyMessage(res.error), 'error')` |
| `src/state/AppContext.jsx` L155 | 同上（addComment） | → `showToast(friendlyMessage(res.error), 'error')` |
| `src/components/NotificationMenu.jsx` L36 | `showToast('操作失败，未写入服务器：' + ...)` | → `showToast(friendlyMessage(res.error), 'error')`（handleMarkRead） |
| `src/components/NotificationMenu.jsx` L49 | 同上（handleMarkAllRead） | → `showToast(friendlyMessage(res.error), 'error')` |
| `src/pages/AdminPage.jsx` L138 | `showToast('操作失败，未写入服务器：' + ...)` | → `showToast(friendlyMessage(res.error), 'error')`（handleModerate） |
| `src/pages/AdminPage.jsx` L176 | 同上（handleDelete） | → `showToast('删除失败：' + (res.error \|\| '未知错误'), 'error')` —— 保留「删除失败」前缀 + friendlyMessage |
| `src/pages/AdminPage.jsx` L201 | 同上（handleMarkAllRead） | → `showToast(friendlyMessage(res.error), 'error')` |
| `src/pages/AdminPage.jsx` L214 | 同上（handleMarkRead） | → `showToast(friendlyMessage(res.error), 'error')` |
| `src/pages/AdminPage.jsx` L232 | 同上（addSensitiveWord） | → `showToast(res.error \|\| '操作失败，未写入服务器', 'error')` —— 此处的 error 是业务中文文案，无需 friendlyMessage |
| `src/pages/AdminPage.jsx` L246 | 同上（removeSensitiveWord） | 同上，业务中文无需 friendlyMessage |
| `src/pages/ProfilePage.jsx` L50 | `showToast('操作失败，未写入服务器：' + ...)` | → `showToast(friendlyMessage(res.error), 'error')`（handleDeleteDraft） |
| `src/pages/ProfilePage.jsx` L63 | 同上（handleWithdraw） | → `showToast(friendlyMessage(res.error), 'error')` |
| `src/pages/ProfilePage.jsx` L83 | 同上（handleRepublish） | → `showToast(friendlyMessage(res.error), 'error')` |

- 原文仍通过 `console.warn` 输出供调试。`friendlyMessage` 在 AppContext 已经 import，其他组件需新增 import。
- **验收对齐**：RLS 拒绝 → Toast「权限不足，请确认已登录且有操作权限」；网络断开 →「网络异常，请检查连接后重试」；原文不再出现在用户可见 toast 中。

### REQ-V26-07 撤回后文件清理 partial failure（P1）

| 位置 | 现状（v2.5） | 改动 |
|------|------|------|
| `src/pages/ProfilePage.jsx` L56-75 | `handleWithdraw`：RPC 成功 → `removeUploadedFiles` + `clearAcquireFile` → dispatch WITHDRAW_POST | 改为：RPC 成功 → `clearAcquireFile(postId)` 先执行 → 成功才 dispatch WITHDRAW_POST + `removeUploadedFiles`（best-effort，失败不阻断）；`clearAcquireFile` 失败 → toast「撤回成功，但 Skill 文件清理失败，请联系管理员手动处理」+ **不 dispatch WITHDRAW_POST** |

- 离线演示态行为不变（直接 dispatch WITHDRAW_POST）。
- **验收对齐**：RPC成功+清理成功 → 正常撤回；clearAcquireFile 失败 → toast 告警 + 本地状态不变 + 刷新后帖子仍为原状态。

### REQ-V26-08 审核成功但审计通知写入失败（P1）

| 位置 | 现状（v2.5） | 改动 |
|------|------|------|
| `src/pages/AdminPage.jsx` L128-146 | `handleModerate`：`res.ok` 即 dispatch MODERATE + 可选 toast warning | 改为：若 `res.warn` 存在 → **不 dispatch MODERATE**，toast warning「审核已生效，但审计记录写入失败，请刷新页面后核对」；仅 `res.ok && !res.warn` 时 dispatch MODERATE |

- 离线演示态行为不变（直接 dispatch MODERATE）。
- **验收对齐**：正常审核 → 正常 dispatch + 列表更新；审计写入失败 → 不 dispatch + toast warning + 列表保持原状 + 刷新后帖子状态已更新（真库已生效）。

### REQ-V26-09 侧栏安全提示归位（P2）

| 位置 | 现状（v2.5） | 改动 |
|------|------|------|
| `src/components/HomeSidebar.jsx` L9 | `import { ..., HOME_SAFETY_NOTE }` | 移除 `HOME_SAFETY_NOTE` import |
| `src/components/HomeSidebar.jsx` L168-199 | `moreOpen` 时渲染「安全与边界提示」卡片（④） | **删除该卡片**；moreOpen 仅保留「热门标签」③ |
| `src/components/HomeSidebar.jsx` L60 | `const [moreOpen, setMoreOpen] = useState(false)` 注释 | 更新注释：moreOpen 折叠仅含「热门标签」 |
| **新增** `src/components/Footer.jsx` | — | 页面底部通栏组件：MUI Dialog/Popover 展示 `HOME_SAFETY_NOTE`；含「Skill 内享 · 内部社区」+ 版本号 + 「社区安全与边界说明」链接 |
| `src/App.jsx` L29-69 | `AppLayout` 无 Footer | 在 `<main>` 闭合后、`<BottomNav />` 前插入 `<Footer />`；登录页不渲染（同 BottomNav 逻辑 `!isAuthGate`） |

- 不删除 `HOME_SAFETY_NOTE` 常量（保留在 constants.js）。
- **验收对齐**：首页侧栏不再出现安全提示；页面底部出现 Footer 含「社区安全与边界说明」链接；点击展开完整安全说明。

### REQ-V26-10 三个内容入口定位明确（P2）

| 位置 | 现状（v2.5） | 改动 |
|------|------|------|
| `src/pages/HomePage.jsx` L142-146 | 精选 SectionTitle `desc="按阅读量与评分综合排出的高价值内容"` | → `desc="人工精选 + 评分加权，每周一更新"` |
| `src/pages/HomePage.jsx` L174-178 | 最新 SectionTitle `desc="来自各部门同事的持续分享"` | → `desc="按发布时间倒序，最近 30 天内的新内容"` |
| `src/pages/DiscoverPage.jsx` L47 | 搜索框 `placeholder="试试搜「周报」「脱敏」「Prompt」「Excel」"` | → `placeholder="按分类 / 关键词搜索与筛选全部已上架内容"` |

- **验收对齐**：首页精选/最新区域各有一行灰色说明文字；发现页搜索框 placeholder 有入口定位说明。

### REQ-V26-11 底部导航 aria-label（P2）

| 位置 | 现状（v2.5） | 改动 |
|------|------|------|
| `src/components/BottomNav.jsx` L37 | `<button ...>` 发布按钮无 `aria-label` | 加 `aria-label="发布分享"` |
| `src/components/BottomNav.jsx` L43 | `<button ...>` 普通 tab 无 `aria-label` | 加 `aria-label={tab.label}`（首页/发现/我的/更多选项） |

- **验收对齐**：屏幕阅读器模式下每个按钮读出对应 label。

### REQ-V26-12 Logo aria-label（P2）

| 位置 | 现状（v2.5） | 改动 |
|------|------|------|
| `src/components/TopNav.jsx` L81 | `<button type="button" onClick={() => navigate('/')}>` 无 `aria-label` | 加 `aria-label="回到首页"` |

- **验收对齐**：屏幕阅读器读出「回到首页」按钮。

### REQ-V26-13 正文阅读型页面 ≥15px（P2）

| 位置 | 现状（v2.5） | 改动 |
|------|------|------|
| `src/pages/PublishPage.jsx` L475 | 预览要点 `<ul>` `text-[13px]` | → `text-[15px]` |
| `src/pages/ProfilePage.jsx` L193 | 评价卡片正文 `<p>` `text-sm leading-6` | → `text-[15px] leading-7` |
| `src/components/PostCard.jsx` L74 | 摘要 `<p>` `text-sm leading-6` | → `text-[15px] leading-6` |

- **豁免项**不变：评论列表（DetailPage 评论区）保持 `text-sm`；元信息（时间/作者/dept/标签）保持 12px；DetailPage 正文已是 15px ✅。
- **验收对齐**：三条线上提后无溢出换行乱。

---

## 2. 文件列表（新增 / 修改，相对路径）

### 新增
| 文件 | 类型 | 要点 |
|------|------|------|
| `src/utils/safeUrl.js` | 工具函数 | `export function safeUrl(url)`：协议白名单校验（https?:// 和 / 开头），其余返回 `#` |
| `src/utils/friendlyError.js` | 工具函数 | `export function friendlyMessage(error)`：RLS/Supabase 常见错误码→中文文案映射 |
| `src/components/Footer.jsx` | 组件 | 页面底部通栏：社区标识+版本号+「社区安全与边界说明」Dialog/Popover 入口（内容复用 `HOME_SAFETY_NOTE`） |

### 修改
| 文件 | 主要改动 | 涉及 REQ |
|------|------|:---:|
| `src/state/reducer.js` | 新增 `SET_ROLE` case：`state.auth.role = action.role` | V26-01 |
| `src/state/AppContext.jsx` | ① 新增 `setRole` useCallback（dispatch SET_ROLE）；② useMemo value 增加 `setRole`；③ toggleFavorite/ratePost/addComment 错误 toast 改用 `friendlyMessage()` | V26-01 / V26-06 |
| `src/data/repository.js` | `fetchNotifications` map 增加 `relatedPostId: row.related_post_id ?? null` | V26-05 |
| `src/pages/DetailPage.jsx` | 下载按钮 href 经 `safeUrl()` 过滤；safeUrl 返回 `#` 时 onClick 拦截 + toast 告警 | V26-02 |
| `src/pages/AdminPage.jsx` | ① handleModerate：`res.warn` 存在时不 dispatch MODERATE；② 所有写操作错误 toast 改用 `friendlyMessage()`；③ 通知 tab 点击 → 标已读 + 跳帖子（有 relatedPostId 时）；④ setRole 解构（T01 补完后自动生效） | V26-01 / V26-05 / V26-06 / V26-08 |
| `src/components/NotificationMenu.jsx` | ① 通知点击 → 标已读 + 跳帖子（有 relatedPostId 时）+ 关闭 Popover；② 错误 toast 改用 `friendlyMessage()` | V26-05 / V26-06 |
| `src/pages/ProfilePage.jsx` | ① 「我的发布」tab 顶部新增状态筛选条；② handleWithdraw：clearAcquireFile 失败不 dispatch + toast 告警；③ 所有写操作错误 toast 改用 `friendlyMessage()`；④ 评价卡片正文 `text-sm`→`text-[15px]` | V26-04 / V26-06 / V26-07 / V26-13 |
| `src/pages/PublishPage.jsx` | ① STEPS 3→2；② 原 step 3 内容合并到 step 2 底部作为「确认与发布区」；③ 顶栏去「发布」按钮，仅保留「返回」+ 标题；④ 「下一步」→「确认发布」；⑤ 预览要点 `text-[13px]`→`text-[15px]` | V26-03 / V26-13 |
| `src/components/HomeSidebar.jsx` | ① 移除「安全与边界提示」卡片及 `HOME_SAFETY_NOTE` 引用；② moreOpen 折叠仅保留「热门标签」 | V26-09 |
| `src/components/BottomNav.jsx` | 5 个 tab 按钮各加 `aria-label` | V26-11 |
| `src/components/TopNav.jsx` | Logo「享」按钮加 `aria-label="回到首页"` | V26-12 |
| `src/components/PostCard.jsx` | 摘要 `text-sm`→`text-[15px]` | V26-13 |
| `src/pages/HomePage.jsx` | 精选 SectionTitle desc →「人工精选 + 评分加权，每周一更新」；最新 SectionTitle desc →「按发布时间倒序，最近 30 天内的新内容」 | V26-10 |
| `src/pages/DiscoverPage.jsx` | 搜索框 placeholder →「按分类 / 关键词搜索与筛选全部已上架内容」 | V26-10 |
| `src/App.jsx` | 在 `<main>` 闭合后插入 `<Footer />`（登录页除外，同 BottomNav 逻辑） | V26-09 |

---

## 3. 数据 / 接口设计

### 3.1 新增工具函数签名

**`src/utils/safeUrl.js`**
```js
/**
 * URL 协议白名单校验 —— 防存储型 XSS（href="javascript:..."）。
 * 仅放行 http: / https: 和 / 开头的相对路径；其余降级为 '#'。
 * @param {string|null|undefined} url
 * @returns {string} 安全 URL 或 '#'
 */
export function safeUrl(url) {
  if (!url || typeof url !== 'string') return '#';
  if (/^(https?:\/\/|\/)/.test(url)) return url;
  return '#';
}
```

**`src/utils/friendlyError.js`**
```js
/**
 * 将 Supabase / RLS 英文错误映射为用户可理解的中文文案。
 * @param {string|Error|null|undefined} error
 * @returns {string} 中文友好文案
 */
export function friendlyMessage(error) {
  if (!error) return '未知错误';
  const msg = String(error?.message ?? error);
  if (/row-level security/i.test(msg)) return '权限不足，请确认已登录且有操作权限';
  if (/duplicate key/i.test(msg)) return '操作重复，请勿重复提交';
  if (/JWT|token|expired/i.test(msg)) return '登录已过期，请重新登录';
  if (/network|fetch|timeout/i.test(msg)) return '网络异常，请检查连接后重试';
  if (/sensitive/i.test(msg)) return msg; // 敏感词命中信息直接透传
  return '操作失败，请稍后重试';
}
```

### 3.2 Reducer 新增 SET_ROLE case

```js
// src/state/reducer.js —— 在 switch(action.type) 中新增
case 'SET_ROLE': {
  // 仅离线演示态使用：AdminPage 切换管理员/普通用户身份。
  // 真库模式 role 由 useAuth → SET_AUTH 同步，SET_ROLE 不会被调用。
  return { ...state, auth: { ...state.auth, role: action.role } };
}
```

### 3.3 Repository fetchNotifications 映射扩展

```js
// src/data/repository.js L241-248 —— 在现有 map 中加一行
return (data || []).map((row) => ({
  id: row.id,
  at: row.at ?? '',
  type: row.type,
  title: row.title ?? '',
  desc: row.description ?? '',
  unread: Boolean(row.unread),
  relatedPostId: row.related_post_id ?? null,  // ← 新增
}));
```

### 3.4 AppContext value 新增 setRole

```js
// src/state/AppContext.jsx
const setRole = useCallback((role) => {
  dispatch({ type: 'SET_ROLE', role });
}, []);

const value = useMemo(() => ({
  state, dispatch, authUser, isSupabaseConfigured,
  showToast, requireLogin, toggleFavorite, ratePost, addComment,
  navigate: routerNavigate, openPost,
  setRole,  // ← 新增
}), [state, authUser, isSupabaseConfigured, showToast, requireLogin,
    toggleFavorite, ratePost, addComment, routerNavigate, openPost]);
```

### 3.5 类图（classDiagram）

```mermaid
classDiagram
  class safeUrl {
    +safeUrl(url) string
  }
  class friendlyError {
    +friendlyMessage(error) string
  }

  class Footer {
    +HOME_SAFETY_NOTE
    +open boolean
    +handleOpen() void
    +handleClose() void
  }

  class AppContext {
    +state State
    +authUser User
    +isSupabaseConfigured boolean
    +toggleFavorite(postId) Promise~boolean~
    +ratePost(postId, value) Promise~boolean~
    +addComment(postId, title, content, rating) Promise~boolean~
    +openPost(postId) void
    +setRole(role) void
    +showToast(message, severity) void
  }

  class reducer {
    +initialState State
    +SET_ROLE case
    +HYDRATE case
    +MODERATE case
  }

  class State {
    +hydrated boolean
    +auth ~isLoggedIn, role~
    +posts Post[]
    +notifications Notification[]
  }

  class Notification {
    +id string
    +at string
    +type string
    +title string
    +desc string
    +unread boolean
    +relatedPostId string|null
  }

  class PublishPage {
    +STEPS 2步
    +form FormState
    +handleSubmit() Promise
  }

  class ProfilePage {
    +postFilter string
    +filteredPosts Post[]
    +statusCounts Object
    +handleWithdraw() Promise
  }

  class NotificationMenu {
    +handleMarkRead(id) Promise
    +navigate to /post/:id
  }

  class AdminPage {
    +handleModerate(post, action, reason) Promise
    +handleDelete() Promise
    +notificationNavigation
  }

  class DetailPage {
    +safeUrl() usage
  }

  AppContext --> reducer : useReducer
  AppContext --> friendlyError : friendlyMessage
  DetailPage --> safeUrl : href 过滤
  NotificationMenu --> repository : markRead
  AdminPage --> repository : moderatePost
  ProfilePage --> repository : withdrawPost/clearAcquireFile
  Footer ..> HOME_SAFETY_NOTE : constants
  App ..> Footer : 全局渲染
```

### 3.6 时序图（sequenceDiagram）—— 关键流程

```mermaid
sequenceDiagram
  autonumber
  actor U as 用户

  Note over U: 流程 A：通知点击直达帖子（REQ-V26-05）
  participant Menu as NotificationMenu
  participant Repo as repository
  participant Router as react-router
  U->>Menu: 点击某条通知
  Menu->>Repo: markNotificationRead(id)
  Repo-->>Menu: {ok}
  Menu->>Menu: dispatch READ_NOTIFICATION(id)
  alt 有 relatedPostId
    Menu->>Router: navigate('/post/' + n.relatedPostId)
    Menu->>Menu: handleClose() 关闭 Popover
  else 无 relatedPostId
    Menu->>Menu: 仅标已读，不导航
  end

  Note over U: 流程 B：撤回文件清理 partial failure（REQ-V26-07）
  participant Profile as ProfilePage
  U->>Profile: 点击「撤回」
  Profile->>Repo: withdrawPost(postId) RPC
  Repo-->>Profile: {ok}
  Profile->>Repo: clearAcquireFile(postId)
  alt clearAcquireFile 成功
    Repo-->>Profile: {ok}
    Profile->>Profile: dispatch WITHDRAW_POST
    Profile->>Repo: removeUploadedFiles (best-effort)
    Profile-->>U: toast「已撤回，Skill 文件已移除，内容留档」
  else clearAcquireFile 失败
    Repo-->>Profile: {ok:false, error}
    Profile->>Profile: 不 dispatch WITHDRAW_POST
    Profile-->>U: toast「撤回成功，但 Skill 文件清理失败，请联系管理员手动处理」
  end

  Note over U: 流程 C：审核 warn 不 dispatch（REQ-V26-08）
  actor A as 管理员
  participant Admin as AdminPage
  A->>Admin: 点击「通过」
  Admin->>Repo: moderatePost(id, 'approve', reason)
  Repo-->>Admin: {ok:true, warn:'审计或通知写入失败'}
  Admin->>Admin: 不 dispatch MODERATE
  Admin-->>A: toast「审核已生效，但审计记录写入失败，请刷新页面后核对」
  A->>A: 刷新页面
  Note over A: HYDRATE 从真库拉回最新状态，帖子已是 normal
```

---

## 4. 任务列表（有序、含依赖、按实现顺序）

> 分组原则：T01 工具+状态地基 → T02 管理台+通知全链路（依赖 T01）→ T03 全局安全+无障碍（仅依赖 T01，可并行 T02）→ T04 发布+个人中心（依赖 T01，可并行 T02/T03）→ T05 全局集成+入口文案（依赖 T01+T04）。
> 验证命令：`npx vitest run --no-file-parallelism`（沙箱防卡死）；`npm run build`。

| 任务 ID | 任务名 | 对应 REQ | 源文件 | 依赖 | 优先级 |
|--------|--------|---------|--------|:---:|:---:|
| **T01** | 项目基础设施：工具函数 + 状态扩展 + Footer 组件 | REQ-V26-01(后端)、REQ-V26-05(数据层)、REQ-V26-06(工具)、REQ-V26-09(Footer组件) | `src/utils/safeUrl.js`（新）、`src/utils/friendlyError.js`（新）、`src/components/Footer.jsx`（新）、`src/state/reducer.js`、`src/state/AppContext.jsx`、`src/data/repository.js` | — | **P0** |
| **T02** | 管理台 + 通知全链路修复 | REQ-V26-01(前端)、REQ-V26-05(通知UI)、REQ-V26-06(AdminPage)、REQ-V26-08 | `src/pages/AdminPage.jsx`、`src/components/NotificationMenu.jsx` | T01 | **P0** |
| **T03** | 全局安全 + 无障碍 + 字号修复 | REQ-V26-02、REQ-V26-11、REQ-V26-12、REQ-V26-13(PostCard) | `src/pages/DetailPage.jsx`、`src/components/BottomNav.jsx`、`src/components/TopNav.jsx`、`src/components/PostCard.jsx` | T01 | **P1** |
| **T04** | 发布体验 + 个人中心修复 | REQ-V26-03、REQ-V26-04、REQ-V26-06(ProfilePage)、REQ-V26-07、REQ-V26-09(侧栏)、REQ-V26-13(Publish/Profile) | `src/pages/PublishPage.jsx`、`src/pages/ProfilePage.jsx`、`src/components/HomeSidebar.jsx` | T01 | **P1** |
| **T05** | 全局集成 + 入口文案 + 最终回归 | REQ-V26-09(集成)、REQ-V26-10 | `src/App.jsx`、`src/pages/HomePage.jsx`、`src/pages/DiscoverPage.jsx` | T01、T04 | **P2** |

**T01 验收要点**：① `safeUrl('javascript:alert(1)')` → `'#'`；`safeUrl('https://x.com/file.zip')` → 原值；② `friendlyMessage(new Error('row-level security'))` → 中文文案；③ reducer `SET_ROLE` case 可切换 `state.auth.role`；④ AppContext `useMemo value` 含 `setRole`，`useApp()` 可解构到；⑤ Footer 组件可独立渲染，Dialog 展开 `HOME_SAFETY_NOTE`；⑥ repository `fetchNotifications` 返回通知含 `relatedPostId` 字段；⑦ `npx vitest run --no-file-parallelism` 通过（114/0 基线不破）。

**T02 验收要点**：① 离线演示态 AdminPage 点击「切换为管理员」不崩溃，角色正常切换；② handleModerate `res.warn` 时不 dispatch MODERATE，toast 提示刷新；③ 所有 AdminPage 写操作错误 toast 显示中文文案；④ NotificationMenu 通知点击：有 relatedPostId → 标已读 + 跳帖子 + Popover 关闭；无 relatedPostId → 仅标已读不跳转；⑤ AdminPage 通知 tab 同理。

**T03 验收要点**：① DetailPage 下载按钮 `javascript:` URL → href=`#` + toast 告警；正常 https URL 可下载；② BottomNav 5 个 tab 均有 `aria-label`；③ TopNav Logo「享」按钮有 `aria-label="回到首页"`；④ PostCard 摘要 15px，line-clamp 不变；⑤ 1280px 无溢出。

**T04 验收要点**：① PublishPage 步数指示器显示 2 步：「选择发布类型 → 填写并确认」；② Step 2 底部有获取区+标签+预览+确认发布按钮；③ 顶栏无「发布」按钮；④ ProfilePage「我的发布」tab 有状态筛选条（全部/审核中/已通过/已拒绝/已下架/已撤回）；⑤ 各状态筛选正确 + 计数准确；⑥ handleWithdraw clearAcquireFile 失败不 dispatch + toast 告警；⑦ ProfilePage 评价正文 15px；⑧ PublishPage 预览要点 15px；⑨ HomeSidebar 无「安全与边界提示」卡片。

**T05 验收要点**：① 页面底部出现 Footer 含「社区安全与边界说明」链接（登录页除外）；② 点击链接展开完整安全说明；③ 首页精选 desc「人工精选 + 评分加权，每周一更新」；④ 首页最新 desc「按发布时间倒序，最近 30 天内的新内容」；⑤ 发现页搜索框 placeholder 为「按分类 / 关键词搜索与筛选全部已上架内容」；⑥ `npm run build` 成功；⑦ `npx vitest run --no-file-parallelism` 全量通过。

---

## 5. 依赖包（无新增）

本轮**无新增第三方依赖**。沿用 package.json 现有依赖：
```
- react@^18.3.1
- react-dom@^18.3.1
- react-router-dom@^6.30.4
- @mui/material@^5.15.20 + @emotion/react@^11.11.4 + @emotion/styled@^11.11.5
- @supabase/supabase-js@^2.45.0
- tailwindcss@^3.4.4 / postcss / autoprefixer
- vite@^5.3.1 / vitest@^4.1.10 / @testing-library/react@^16 / jsdom@^24
```
> 注意：不要 `npm install` 任何新包；`package-lock.json` 不应有 diff（除非已有未提交变更）。

---

## 6. 共享知识（跨文件约定）

1. **safeUrl 使用规范**：
   - 仅用于 `<a href>` / `<Button component="a" href>` 等动态 URL 场景。
   - 协议白名单：`https?://` 和 `/` 开头；其余一律返回 `#`。
   - safeUrl 返回 `#` 时，调用方应额外设置 `onClick` 拦截并 toast 告警（防止用户点击后无反应）。
   - 静态路由（如 `navigate('/')`）和 `onClick` 导航不需要 safeUrl。

2. **friendlyMessage 调用约定**：
   - 所有面向用户的错误 toast **必须**经过 `friendlyMessage(res.error)` 处理，**不再拼接原文**。
   - 原文仍通过 `console.warn('[组件名] 操作失败：', e)` 输出供调试。
   - 业务中文文案（如敏感词「已在词库中」、发布失败「命中敏感词」）**不需**经过 friendlyMessage —— 这些是后端返回的中文业务消息，直接展示。
   - 调用方统一 `import { friendlyMessage } from '../utils/friendlyError.js';`（相对路径按文件位置调整）。

3. **发布确认流程（v2.6 变更）**：
   - 步数：2 步（选择发布类型 → 填写并确认）。
   - 「确认发布」按钮位于 Step 2 底部确认区，校验逻辑与 v2.5 完全一致（必填 + 敏感词 + uploadBusy）。
   - 顶栏仅「返回」+ 标题「发布分享」，**无**「发布」主操作按钮。
   - 第 1 步 → 返回 = 退出发布页；第 2 步 → 返回 = 回到第 1 步（保留已填内容）。

4. **通知数据结构（前端形状扩展）**：
   - v2.5：`{ id, at, type, title, desc, unread }`
   - v2.6 新增：`{ ..., relatedPostId: string|null }` —— 来自 `notifications.related_post_id` 列（v2.5 迁移 0010 已建）。
   - 点击通知逻辑：先 `markRead(id)` → 若有 `relatedPostId` 则 `navigate('/post/' + relatedPostId)` + 关闭 Popover；无则仅标已读。

5. **审核 warn 处理（v2.6 新规）**：
   - `moderatePost` 返回 `{ ok: true, warn: '...' }` 时 → **不 dispatch MODERATE**，toast warning 指引刷新。
   - 刷新后通过 HYDRATE 从真库拉回最新帖子状态。
   - 离线演示态忽略此逻辑（直接 dispatch MODERATE）。

6. **撤回文件清理（v2.6 新规）**：
   - `withdrawPost` RPC 成功 → `clearAcquireFile(postId)` → 成功才 dispatch WITHDRAW_POST + `removeUploadedFiles`（best-effort）。
   - `clearAcquireFile` 失败 → toast 告警 + **不 dispatch WITHDRAW_POST**。
   - 离线演示态忽略（直接 dispatch WITHDRAW_POST）。

7. **字号基线（v2.6 新增）**：
   - 正文阅读 ≥15px（本轮新增）：PublishPage 预览要点、ProfilePage 评价正文、PostCard 摘要。
   - 已有基线不变：正文 ≥13px、数据/元信息 ≥12px、重要数据 ≥14px（v2.5 已全量扫清）。
   - 豁免：评论列表（社交互动区）保持 `text-sm`(14px)；元信息（时间/作者/标签）保持 12px。

8. **测试命令（沙箱坑）**：全量跑必须 `npx vitest run --no-file-parallelism`。

---

## 7. 待明确事项（PRD 6 个待确认均已按默认值实施）

| # | 事项 | PRD 默认 | 本方案决策 | 是否偏离 |
|---|------|---------|-----------|:---:|
| Q1 | REQ-V26-03 顶栏「发布」按钮是否保留 | 去掉 | 去掉。顶栏仅保留「返回」+ 标题「发布分享」 | 否（按默认） |
| Q2 | REQ-V26-07 `removeUploadedFiles` 是否仍需执行 | 仍需执行 | best-effort 执行，失败不阻断 dispatch（仅 storage 空间影响） | 否（按默认） |
| Q3 | REQ-V26-08 审核 warn 不 dispatch 意味着管理员要点两次 | 是 | 是。toast 明确指引「请刷新页面后核对」 | 否（按默认） |
| Q4 | REQ-V26-09 Footer 安全说明用 Popover 还是独立页面 | Popover/Dialog | MUI Dialog 展开（轻量，内容仅一段 `HOME_SAFETY_NOTE`） | 否（按默认） |
| Q5 | REQ-V26-10 发现页入口说明放在哪里 | 搜索框 placeholder | 搜索框 placeholder 改为「按分类 / 关键词搜索与筛选全部已上架内容」 | 否（按默认） |
| Q6 | REQ-V26-13 PostCard 摘要 14→15px 是否影响卡片高度 | 不影响 | PostCard 本身弹性设计 + `line-clamp-2` 不变，不会溢出 | 否（按默认） |

> 本轮全部 6 个待确认问题均按 PRD 默认值直接实施，无偏离。

---

### 任务依赖图

```mermaid
graph LR
    T01[T01 项目基础设施<br/>safeUrl+friendlyError+Footer<br/>+reducer+AppContext+repository] --> T02[T02 管理台+通知全链路<br/>AdminPage+NotificationMenu]
    T01 --> T03[T03 全局安全+无障碍+字号<br/>DetailPage+BottomNav+TopNav+PostCard]
    T01 --> T04[T04 发布体验+个人中心<br/>PublishPage+ProfilePage+HomeSidebar]
    T04 --> T05[T05 全局集成+入口文案<br/>App+HomePage+DiscoverPage]
```

> 说明：T01 是唯一地基（safeUrl、friendlyError、setRole、Footer 组件）；T02/T03/T04 仅依赖 T01 可并行实施；T05 依赖 T04（Footer 集成需确认 HomeSidebar 安全提示已移除，避免双重展示）。

---

*本文档为 v2.6 增量架构设计与任务分解一体输出；工程师按 T01 → T02/T03/T04（可并行）→ T05 顺序实现。全部 13 条 REQ 无后端变更、无新增依赖；6 个待确认问题均按 PRD 默认值实施，无偏离。*
