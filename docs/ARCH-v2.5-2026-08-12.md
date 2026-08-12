# Skill 内享 · v2.5 增量 · 系统设计与任务分解（打磨轮 11 项）

> 文档角色：架构师（高见远 / Bob）
> 适用阶段：v2.5 增量（**基于 v2.4 已上线状态**，最小变更原则）
> 阅读对象：主理人、PM、工程师、QA
> 关联：`PRD-v2.5-2026-08-12.md`（本轮需求 11 条 REQ）、`DESIGN-AUDIT-2026-08-12.md`（问题来源）、`ARCH-v2.4-2026-08-11.md`（上轮架构基线）
> 技术栈（沿用）：Vite + React 18 + MUI + Tailwind CSS + Supabase（纯前端 SPA，无 Edge Functions；后端 = RLS + 触发器 + SECURITY DEFINER RPC）
> 基线：测试 106/0；⚠️ 全量跑 vitest 必须加 `--no-file-parallelism`（沙箱 forks 并行会卡死）

---

## 0. 变更总览（11 条 REQ × 实现策略）

| REQ | 优先级 | 一句话方案 | 改动层次 | 涉及任务 |
|-----|:---:|------|------|:---:|
| REQ-V25-01 | P0 | 演示文案清理：首页 Tag / 详情 Toast / 登录页告警（`import.meta.env.DEV` 控制） | 前端（Home/Detail/Login） | T03 / T04 |
| REQ-V25-02 | P0 | 移动端（<lg）顶部右侧只留登录/退出+通知，「发布/我的」交还底部导航 | 前端（TopNav） | T02 |
| REQ-V25-03 | P0 | 真库模式移除固定延时：`useSimulatedLoading` 改由 `state.hydrated` 驱动骨架屏 | 前端（hook + reducer + AppContext） | T01 |
| REQ-V25-04 | P1 | 字号基线：正文 ≥13px、数据 ≥12px、重要数据 ≥14px（全站 grep 清 11/11.5 正文类） | 前端（多文件，按页面归属分散） | T02-T05 |
| REQ-V25-05 | P1 | 详情页返回兜底：`history.state.idx > 0` 才 `-1`，否则 `navigate('/', {replace:true})` | 前端（DetailPage） | T04 |
| REQ-V25-06 | P1 | 铃铛全用户；普通用户下拉通知（新组件）；「被收藏」通知走 favorites 触发器 | 前端（TopNav+新组件）+ 后端（0010 触发器） | T01 / T02 |
| REQ-V25-07 | P1 | **管理员删帖**：四态可删；normal 二次确认+原因必填；`admin_delete_post` RPC（审计+删行+返回 storage paths）+ 管理员 storage 删除策略 | 后端（0010 RPC/策略）+ 前端（AdminPage/repository/reducer） | T01 / T05 |
| REQ-V25-08 | P2 | `.glass*` 加 `@supports not (backdrop-filter)` 实底兜底 | 前端（index.css） | T03 |
| REQ-V25-09 | P2 | 暖金收敛到「评分/热榜」两处；其余（光晕/待审/安全提示/未读高亮/管理员标签/我的评价）→ 青或中性 | 前端（Home/HomeSidebar/Detail/TopNav/AdminPage） | T02-T05 |
| REQ-V25-10 | P2 | 品牌区压缩为单行横幅（去 4 统计卡/大段文案），首屏见内容 | 前端（HomePage） | T03 |
| REQ-V25-11 | P2 | 侧栏「热门标签+安全提示」折进「更多」展开项 | 前端（HomeSidebar） | T03 |

**核心设计取舍（与 PRD 默认值的差异，均已在 §7 待明确事项登记）**：
1. 「被收藏」通知由 **favorites AFTER INSERT 触发器** 实现（PRD 表述为「toggleFavorite 成功后 insert」）——触发器在收藏 INSERT 同一事务内原子完成，前端零改动，且天然覆盖任何收藏写入路径。
2. `useSimulatedLoading` 真库分支引入 **全局 `state.hydrated`**（初值 false，HYDRATE 后 true；hydrate 失败兜底置 true 防死骨架屏）。
3. 非 normal 状态的删帖也统一走同一个确认弹窗（原因可选、预填默认文案），仅 normal 强制原因必填——比 PRD「一键删」更防误触，实现统一。

---

## 1. 实现方案 + 变更清单（逐条 REQ）

### REQ-V25-01 演示残留文案清理（P0）
| 位置 | 现状（v2.4） | 改动 |
|------|------|------|
| `src/pages/HomePage.jsx` | `<Tag tone="gold">内部社区 · 演示原型</Tag>` | 改为 `<Tag tone="cyan">内部社区</Tag>`（tone 一并收敛，REQ-09） |
| `src/pages/DetailPage.jsx` copyLink | Toast「仓库链接已复制到剪贴板（演示态）」 | 去掉「（演示态）」→「仓库链接已复制到剪贴板」 |
| `src/pages/DetailPage.jsx` downloadZip | Toast「已触发下载：xxx（演示占位，不产生真实文件）」 | 去掉后缀 →「已触发下载：xxx」；有 `acquire.file` 时走真实下载按钮（现状已支持，不动） |
| `src/pages/DetailPage.jsx` 导入指引弹窗 | 「以下步骤为演示文案」 | 改「以下步骤为示例文案」（避免 grep「演示」误伤，REQ-01 验收要求全站无渲染态演示残留） |
| `src/pages/LoginPage.jsx` Tag | 未配置时恒显「后端尚未配置」 | 定义 `const showDevWarn = !isSupabaseConfigured && (import.meta.env.DEV || import.meta.env.VITE_SHOW_DEV_WARNINGS === 'true')`；Tag：配置时「真实账号登录」，未配置时仅 `showDevWarn` 渲染「后端尚未配置」（生产构建不渲染） |
| `src/pages/LoginPage.jsx` Alert | 未配置时恒显「后端尚未配置…」Alert | 条件改为 `showDevWarn` |

- 验收对齐：真库（.env 配置）下全站无「演示原型 / 演示态 / 演示占位 / 演示文案」渲染；`npm run build && preview` 未配置后端也不显示告警；离线演示态 dev 模式仍显示告警。

### REQ-V25-02 移动端入口去重（P0）
- `src/components/TopNav.jsx`：右侧 `actionItems`（发布/我的）外层容器加 `hidden lg:flex`（仅桌面渲染）；外层用户区容器保留 `flex flex-1 items-center justify-end gap-2 lg:flex-none`，移动端右侧只剩 登录/退出 + 铃铛。
- 结构示意：
  ```
  <div class="flex flex-1 items-center justify-end gap-2 lg:flex-none">
    <div class="hidden items-center gap-2 lg:flex">{actionItems…}</div>   ← 新增包裹层
    {user ? <Tag/><铃铛/><退出/> : <Button>登录</Button>}
  </div>
  ```
- `src/components/BottomNav.jsx` 无结构变化（发布/我的已存在，承担移动端入口）。

### REQ-V25-03 移除真库假加载（P0）
- `src/state/reducer.js`：`initialState` 增加 `hydrated: false`；`HYDRATE` 分支无条件 `hydrated: true`。
- `src/state/AppContext.jsx`：hydrate `catch` 中补 `dispatch({ type: 'HYDRATE', payload: {} })`（失败保留 seed 且不再卡骨架屏）。
- `src/hooks/useSimulatedLoading.js`：
  ```js
  import { isSupabaseConfigured } from '../lib/supabaseClient.js';
  import { useApp } from '../state/AppContext.jsx';

  export function useSimulatedLoading(delay = 620, key = 'default') {
    const { state } = useApp();
    const [loading, setLoading] = useState(true);
    useEffect(() => {
      if (isSupabaseConfigured) { setLoading(!state.hydrated); return undefined; } // 真库：hydrate 驱动
      setLoading(true);                                                           // 离线：原固定延时
      const timer = setTimeout(() => setLoading(false), delay);
      return () => clearTimeout(timer);
    }, [delay, key, state.hydrated]);
    return loading;
  }
  ```
- 效果：真库下无 400-600ms 固定等待；首拉（hydrate 完成前）骨架屏可见、数据就绪即渲染；切页不再闪骨架屏（hydrated 已是 true）；离线演示态行为与 v2.4 完全一致。5 个调用点（Home/Detail/Discover/Admin/Profile）**签名不变**，只改 hook 实现。

### REQ-V25-04 最小字号提升（P1）
基线：正文 ≥13px、数据/元信息 ≥12px、重要数据（统计值/榜单排名）≥14px。徽标类（角标 `px-2 py-0.5`、头像首字母、序号圆圈、Tag xs）豁免。
| 文件 | 位置 | 现值 → 目标 |
|------|------|------|
| `src/components/TopNav.jsx` | 品牌副标「AI / 工具技能社区」 | 11 → 12（元信息） |
| `src/components/BottomNav.jsx` | 底部 tab 标签 | 11 → 12（数据） |
| `src/components/HomeSidebar.jsx` | CardHead desc | 11.5 → 13（正文说明） |
| `src/components/HomeSidebar.jsx` | Top10 metric | 11.5 → 12（数据） |
| `src/components/HomeSidebar.jsx` | Top10 底部说明 | 11 → 12（元信息） |
| `src/components/HomeSidebar.jsx` | 推荐 subtitle | 11.5 → 13（正文说明） |
| `src/components/HomeSidebar.jsx` | 安全提示标题/正文 | 12.5 → 13、11.5 → 13（正文） |
| `src/components/PostCard.jsx` | meta 行 | 11 → 12（数据） |
| `src/pages/DetailPage.jsx` | Stat label / 评论 dept / 评论时间 | 11 → 12（数据） |
| `src/pages/ProfilePage.jsx` | 评价时间 / 统计标签 | 11 → 12（数据） |
| `src/pages/AdminPage.jsx` | 通知时间 | 11 → 12（数据） |
| `src/components/publish/AutoRecordPanel.jsx` | 说明 | 12.5 → 13（正文） |
| `src/components/publish/PublishAcquireSection.jsx` / `PublishMediaSection.jsx` | 说明 | 11.5 → 13（正文） |
| `src/components/publish/PublishNoticePanel.jsx` | 说明 / 底部 | 12.5 → 13、11 → 12 |
| `src/components/upload/FileUploader.jsx` | 离线提示 | 11.5 → 13（正文说明） |
| `src/components/upload/UploadPreviewGrid.jsx` | 文件大小 / 重试按钮 / 空态说明 | 11 → 12、11 → 12、12.5 → 13 |
| 保留豁免 | MediaWall 角标、DetailPage 序号/头像、StatusChip xs、PublishTypeTabs 角标 | — |

- 验收对齐：全站 grep 无「正文类」`text-[11px]/text-[11.5px]`；1280px 无溢出换行。

### REQ-V25-05 详情页返回兜底（P1）
- `src/pages/DetailPage.jsx`：
  ```js
  const backToFeed = () => {
    if (typeof window !== 'undefined' && window.history?.state?.idx > 0) navigate(-1);
    else navigate('/', { replace: true });
  };
  ```
- 空态「回到列表」复用同一 `backToFeed`（现状 `onAction={backToFeed}` 已满足）。

### REQ-V25-06 普通用户通知入口（P1）
**前端**
- `src/components/TopNav.jsx`：铃铛改为对所有登录用户渲染——
  - 管理员：点击跳 `/admin`（保持管理闭环，现状不变）；
  - 普通用户：渲染新组件 `<NotificationMenu />`。
- 新增 `src/components/NotificationMenu.jsx`（MUI Popover + Badge）：
  - 铃铛 + 未读角标（沿用 `state.notifications` 未读数）；
  - 点击展开下拉：渲染 `state.notifications`（RLS 已保证仅本人相关行；管理员广播行对普通用户不可见）；
  - 单条点击 → `markNotificationRead(id)` 成功后再 `dispatch READ_NOTIFICATION`（离线态直接 dispatch）；
  - 「全部已读」→ `markAllNotificationsRead()` + `dispatch READ_ALL_NOTIFICATIONS`；
  - 未读高亮背景 `rgba(240,194,138,…)` → 青色 `rgba(122,174,192,0.18)`（REQ-09）；空态「暂无通知」。
**后端（0010）**
- `notifications` 增列 `related_post_id uuid references public.posts (id) on delete cascade`（被收藏通知关联帖；删帖时该通知级联清除——与 REQ-07 数据一致性一致）。
- favorites **AFTER INSERT** 触发器 `notify_favorite_author()`（security definer）：
  - 条件：帖子存在且 `status = 'normal'`、收藏者 ≠ 作者；
  - 去重：同 `recipient_id + type='favorite' + related_post_id` 已有**未读**通知时跳过（PRD Q3 口径：同用户同帖只通知第一次）；
  - 插入：`type='favorite'`、`title='你的内容被收藏了'`、`description='「{title}」被同事收藏，看看它帮到了谁。'`、`unread=true`、`related_post_id=new.post_id`。
- 前端 `fetchNotifications` 映射无需展示 `related_post_id`（可保留透传，无副作用）。

### REQ-V25-07 管理员删帖（P1，本轮唯一新功能）
**后端（0010）**
1. RPC `admin_delete_post(p_post_id uuid, p_reason text default '') returns table (storage_url text)`（security definer，仅 authenticated 可调用，RPC 内 `is_admin()` 校验）：
   - ① 校验管理员（否则 raise）；
   - ② 查 `title/media/acquire`（取 storage URL：`media[].url` + `acquire.file.url`）；
   - ③ **先写审计**（`action='删除'`、`target_title/target=title`、`note=p_reason`、`actor` 由 guard 自动填；`target_post_id` 在随后删帖时被 FK `on delete set null` 置空，审计行保留——PRD Q6 拍板）；
   - ④ **再删帖子行**：FK 级联清 comments / ratings / favorites / view_dedup / likes；
   - ⑤ 逐条 `return next storage_url`，供前端 best-effort 删 storage。
2. storage 策略「skillhub 管理员删除」：
   ```sql
   drop policy if exists "skillhub 管理员删除" on storage.objects;
   create policy "skillhub 管理员删除"
     on storage.objects for delete to authenticated
     using (bucket_id = 'skillhub' and public.is_admin());
   ```
   解决「本人删除」策略（owner=auth.uid()）拦管理员删他人文件的坑。
3. 审计/通知一致性：被删帖的「被收藏」通知因 `related_post_id on delete cascade` 一并清除；审核通知（无 related_post_id）不受影响；审计「删除」行保留（target_post_id 置空）。
**前端**
- `src/data/repository.js` 新增 `deletePost(postId, reason)`：
  - 未配置：`{ ok:false, error:'后端未接入' }`；
  - 真库：`supabase.rpc('admin_delete_post', { p_post_id, p_reason })` → 取 `storage_url` 数组 → `removeUploadedFiles(urls)` best-effort（`pathFromPublicUrl` 过滤无效 URL，seed 假 URL 天然被滤掉）→ `{ ok:true }` 或 `{ ok:true, warn:'帖子已删除，但部分关联文件清理失败…' }`（帖子删除不可回滚，文件清理失败只 warn 不报错）。
- `src/state/reducer.js` 新增 `DELETE_POST` action：
  - `posts` 过滤该帖；`comments`/`ratings` 删对应 key；`favorites` 过滤该帖 id；
  - `auditLog` push「删除」（离线态演示用，真库审计由 RPC 写）；
  - toast「已删除并清理关联数据」（`action.warn` 时 severity=warning 并追加提示）。
- `src/pages/AdminPage.jsx`：
  - 新增 state `deleteTarget` / `deleteReason`；每个 `PostRow`（四态全部）新增「删除」按钮（红色 outline，disabled=processingId）；
  - 点击删除 → 统一弹 `Dialog`：明示「删除后不可恢复，评论/评分/收藏/文件将一并清除」+ 原因输入；`status==='normal'` 时原因**必填**（校验不通过只 toast 不执行），其余状态原因可选（预填「管理员彻底删除」）；
  - 确认流程：离线 → `dispatch DELETE_POST`；真库 → `deletePost()` 成功再 `dispatch DELETE_POST`（携带 warn）；失败 toast + 本地不动；
  - 成功 toast「已删除并清理关联文件」；warn toast 提示部分文件清理失败。
- 验收对齐：四态可删；normal 二次确认+原因必填、确认前不执行；删后列表消失、关联行消失（真库核对）、storage 对象消失、audit_logs 含「删除」记录、删他人文件不被 RLS 拦；离线演示态可用。

### REQ-V25-08 玻璃拟态降级（P2）
- `src/index.css` `@layer components` 之后追加：
  ```css
  @supports not ((backdrop-filter: blur(1px)) or (-webkit-backdrop-filter: blur(1px))) {
    .glass      { background: rgba(255,255,255,0.96); }
    .glass-thin { background: rgba(255,255,255,0.96); }
    .glass-deep { background: rgba(255,255,255,0.97); }
  }
  ```
  圆角/边框/阴影保留；支持 blur 的浏览器视觉不变。

### REQ-V25-09 暖金点缀收敛（P2）
暖金语义保留 2 处：**评分**（RatingStars 星标、DetailPage 评分 Stat `tone="#B08337"`、评论星级 `#B08337`）、**热榜**（HomeSidebar Top10 排名底色 + `🔥 热榜` Tag tone="gold"）。
| 位置 | 现值（暖金） | 改后（青/中性） |
|------|------|------|
| HomePage 品牌光晕 | `radial-gradient(rgba(240,194,138,0.34)…)` | `radial-gradient(rgba(122,174,192,0.34)…)` 青晕 |
| HomePage 待审横幅 | `rgba(240,194,138,0.20)` | `rgba(122,174,192,0.20)` |
| HomePage「我们不做」卡 | `rgba(240,194,138,0.16)` + border | `rgba(61,110,127,0.10)` + border 同色系 |
| HomeSidebar 安全提示卡 | `rgba(240,194,138,0.20)` / `#8A5F22` | `rgba(122,174,192,0.18)` / `#2F6274` |
| TopNav 管理员标签 | `Tag tone="gold"` | `Tag tone="cyan"` |
| DetailPage「我的评价」Tag | `tone="gold"` | `tone="cyan"` |
| AdminPage 通知未读高亮 | `rgba(240,194,138,0.18)` | `rgba(122,174,192,0.18)` |
| UploadPreviewGrid 重试按钮 | `rgba(240,194,138,0.28)` | `rgba(122,174,192,0.28)`（或 danger 底，随 T04 调整） |
| 保留 | HomeSidebar 排名 Top3 渐变 + 🔥 Tag、评分色 | — |

### REQ-V25-10 首页首屏内容上浮（P2）
- `src/pages/HomePage.jsx` 品牌区 `GlassPanel` 压缩为**单行横幅级**（高 ≤ ~120px）：
  - 保留：logo「享」+ h1「Skill 内享」（可降为 `text-lg/xl`）+ 一行 slogan（`text-[13px]`，去 `max-w-2xl` 大段）+ 主 CTA「去发现好用的 Skill」内联；
  - 删除：4 统计卡 grid、次 CTA「分享我的经验」可保留为小按钮或并入（建议保留主 CTA，次 CTA 可省）；
  - 删除：`totalReads` / `deptCount` 计算与 `selectParticipatingDeptCount` 引用（无统计卡后无用）；
  - 光晕改青晕（REQ-09）；
  - 「按分类逛一逛」「本周精选」「最新沉淀」保持紧凑；确保 1280×800 不滚动可见 ≥1 张信息流卡片。
- 验收对齐：品牌区 ≤120px、首屏见内容、移动端同样生效。

### REQ-V25-11 侧栏卡片折叠（P2）
- `src/components/HomeSidebar.jsx`：`useState(moreOpen)`；
  - 默认渲染：① 今日 Skill Top 10、② 为你推荐；
  - 之后渲染「更多」按钮（`IconDots`/chevron，展开/收起）；
  - `moreOpen` 时渲染：③ 热门标签、④ 安全与边界提示；
  - 展开/收起无布局跳动（内容区 `transition` 可选，不加动画复杂度）。
- 验收对齐：1280×800 侧栏默认两卡+折叠项 ≤ 一屏；移动端同样生效。

---

## 2. 文件列表（新增 / 修改，相对路径）

### 新增
| 文件 | 类型 | 要点 |
|------|------|------|
| `supabase/migrations/0010_v25_polish.sql` | SQL 迁移 | notifications.related_post_id + notify_favorite_author 触发器 + admin_delete_post RPC + storage「管理员删除」策略（幂等） |
| `src/components/NotificationMenu.jsx` | 组件 | 普通用户铃铛下拉：列表 + 单条/全部已读 + 未读角标 + 青色高亮 |

### 修改
| 文件 | 主要改动 |
|------|------|
| `src/hooks/useSimulatedLoading.js` | 真库模式由 `state.hydrated` 驱动；离线模式保留原延时（REQ-03） |
| `src/state/reducer.js` | `hydrated` 初始 false + HYDRATE 置 true；新增 `DELETE_POST` action（REQ-03/07） |
| `src/state/AppContext.jsx` | hydrate catch 补 `HYDRATE` dispatch（失败兜底防死骨架屏）（REQ-03） |
| `src/data/repository.js` | 新增 `deletePost(postId, reason)`：RPC + storage best-effort 清理（REQ-07）；`fetchNotifications` 可选透传 related_post_id |
| `src/components/TopNav.jsx` | 移动端隐藏 actionItems（REQ-02）；铃铛全用户 + 引入 NotificationMenu（REQ-06）；管理员标签 gold→cyan（REQ-09）；副标字号 11→12（REQ-04） |
| `src/components/BottomNav.jsx` | tab 标签字号 11→12（REQ-04） |
| `src/pages/HomePage.jsx` | 演示 Tag →「内部社区」（REQ-01）；品牌区单行横幅、去统计卡（REQ-10）；光晕/待审/「我们不做」暖金→青/中性（REQ-09） |
| `src/components/HomeSidebar.jsx` | 更多折叠（REQ-11）；字号上提（REQ-04）；安全提示暖金→青（REQ-09） |
| `src/components/PostCard.jsx` | meta 字号 11→12（REQ-04） |
| `src/pages/DetailPage.jsx` | Toast 去演示后缀（REQ-01）；返回兜底（REQ-05）；字号上提（REQ-04）；「我的评价」Tag→cyan（REQ-09） |
| `src/pages/LoginPage.jsx` | 「后端尚未配置」告警/ Tag 受 `showDevWarn` 控制（REQ-01） |
| `src/pages/ProfilePage.jsx` | 时间/统计标签字号 11→12（REQ-04） |
| `src/pages/AdminPage.jsx` | 四态删除按钮 + 确认弹窗（原因必填/可选）（REQ-07）；通知时间字号（REQ-04）；未读高亮暖金→青（REQ-09） |
| `src/pages/PublishPage.jsx` | 小字号/说明文案按需（REQ-04） |
| `src/components/publish/*.jsx`（AutoRecordPanel / PublishAcquireSection / PublishMediaSection / PublishNoticePanel / PublishTypeTabs） | 说明文字字号 11.5/12.5 → 13、元信息 11 → 12（REQ-04） |
| `src/components/upload/FileUploader.jsx` / `UploadPreviewGrid.jsx` | 说明/大小/重试按钮字号（REQ-04）；重试按钮暖金→青（REQ-09） |
| `src/components/detail/MediaWall.jsx` | 徽标类豁免，无需改（若工程师顺手可不动） |
| `src/index.css` | `.glass*` `@supports not` 实底兜底（REQ-08） |
| `src/state/reducer.test.js` | 补 `DELETE_POST` / `hydrated` 用例（T05） |
| `src/data/repository.test.js` | 补 `deletePost` 未配置分支 + `removeUploadedFiles` 路径过滤用例（T05） |
| `src/pages/pages.smoke.test.jsx` | 对齐压缩后的首页/登录页断言（仅当断言文本受影响时；预期无需大改）（T05） |

---

## 3. 数据 / 接口设计

### 3.1 新增 RPC：`admin_delete_post`
```sql
create or replace function public.admin_delete_post(
  p_post_id uuid,
  p_reason  text default ''
)
returns table (storage_url text)
language plpgsql
security definer
set search_path = pg_catalog, public
as $$
declare
  v_title text; v_media jsonb; v_acquire jsonb; v_actor_name text; v_url text;
begin
  if not public.is_admin() then raise exception '仅管理员可删除帖子'; end if;

  select title, media, acquire into v_title, v_media, v_acquire
    from public.posts where id = p_post_id;
  if v_title is null then raise exception '帖子不存在'; end if;

  select display_name into v_actor_name from public.profiles where id = auth.uid();

  -- ① 审计留痕（先写；随后帖子删除触发 target_post_id → NULL，审计行保留）
  insert into public.audit_logs (
    actor_id, actor_name, actor, action,
    target_post_id, target_title, target, note, created_at, at
  ) values (
    auth.uid(), coalesce(v_actor_name, ''), coalesce(v_actor_name, ''), '删除',
    p_post_id, v_title, v_title, coalesce(p_reason, ''), now(), now()
  );

  -- ② 删帖：FK 级联清 comments / ratings / favorites / view_dedup / likes
  delete from public.posts where id = p_post_id;

  -- ③ 返回 storage 资源 URL（media[] + acquire.file），前端 best-effort 删除
  for v_url in
    select elem->>'url' from jsonb_array_elements(coalesce(v_media, '[]'::jsonb)) as elem
      where elem->>'url' is not null
    union all
    select v_acquire->'file'->>'url' where v_acquire->'file'->>'url' is not null
  loop
    if v_url <> '' then storage_url := v_url; return next; end if;
  end loop;
end;
$$;
revoke all on function public.admin_delete_post(uuid, text) from public;
grant execute on function public.admin_delete_post(uuid, text) to authenticated;
```
> 说明：RPC 内写审计会触发 `guard_audit_log_write`（管理员放行，自动填 actor）；`DELETE posts` 无 before delete 触发器，无需新增豁免。

### 3.2 新增触发器：`notify_favorite_author`（被收藏通知）
```sql
create or replace function public.notify_favorite_author()
returns trigger language plpgsql security definer set search_path = pg_catalog, public
as $$
declare v_author uuid; v_status public.post_status; v_title text;
begin
  select author_id, status, title into v_author, v_status, v_title
    from public.posts where id = new.post_id;
  if v_author is null or v_status <> 'normal'::public.post_status or v_author = new.user_id then
    return null;
  end if;
  if exists (
    select 1 from public.notifications n
    where n.recipient_id = v_author and n.type = 'favorite'
      and n.related_post_id = new.post_id and n.unread = true
  ) then return null; end if;
  insert into public.notifications
    (recipient_id, type, title, description, unread, created_at, at, related_post_id)
  values
    (v_author, 'favorite', '你的内容被收藏了',
     '「' || v_title || '」被同事收藏，看看它帮到了谁。', true, now(), now(), new.post_id);
  return null;
end;
$$;
drop trigger if exists notify_favorite_author on public.favorites;
create trigger notify_favorite_author
  after insert on public.favorites
  for each row execute function public.notify_favorite_author();
```

### 3.3 表结构变更
```sql
alter table public.notifications add column if not exists related_post_id uuid
  references public.posts (id) on delete cascade;
create index if not exists idx_notif_related_post on public.notifications (related_post_id);
```
- 前端 `Notification` 展示形状不变：`{ id, at, type, title, desc, unread }`（`desc` 来自 `description` 列）。

### 3.4 storage 策略
```sql
drop policy if exists "skillhub 管理员删除" on storage.objects;
create policy "skillhub 管理员删除"
  on storage.objects for delete to authenticated
  using (bucket_id = 'skillhub' and public.is_admin());
```
- 与既有「skillhub 本人删除」（owner=auth.uid()）叠加：作者删自己的文件走本人策略；管理员删任意帖文件走管理员策略。

### 3.5 类图（classDiagram）
```mermaid
classDiagram
  class Post {
    +id string
    +type string
    +title string
    +category string
    +author {name, dept}
    +summary string
    +points string[]
    +tags string[]
    +status 'pending-review'|'normal'|'rejected'|'taken-down'|'removed'
    +reads number
    +favs number
    +rating number
    +ratingCount number
    +media Array~{url,name,size,mime}~
    +acquire {link, zip, guide, file?}
  }
  class Notification {
    +id string
    +at string
    +type 'review'|'favorite'|...
    +title string
    +desc string
    +unread boolean
  }
  class AuditLog {
    +id string
    +at string
    +actor string
    +action string
    +target string
    +note string
  }

  class AppContext {
    +state State
    +authUser User
    +isSupabaseConfigured boolean
    +toggleFavorite(postId) Promise~boolean~
    +ratePost(postId, value) Promise~boolean~
    +addComment(postId, title, content, rating) Promise~boolean~
    +openPost(postId) void
  }
  class reducer {
    +initialState State
    +reducer(state, action) State
  }
  class State {
    +hydrated boolean
    +posts Post[]
    +comments Object~postId, Comment[]~
    +ratings Object~postId, number~
    +favorites string[]
    +notifications Notification[]
    +auditLog AuditLog[]
  }
  class useSimulatedLoading {
    +useSimulatedLoading(delay, key) boolean
  }
  class repository {
    +fetchPosts() Promise~Post[]~
    +fetchNotifications() Promise~Notification[]~
    +toggleFavorite(postId, userId) Promise~{ok, action?}~
    +moderatePost(postId, action, reason) Promise~{ok, post?, warn?}~
    +deletePost(postId, reason) Promise~{ok, warn?}~
    +removeUploadedFiles(paths) Promise~{ok}~
  }
  class TopNav {
    +user User
    +unread number
    +actionItems hidden on <lg
    +bell for all logged-in users
  }
  class NotificationMenu {
    +anchorEl Element
    +markRead(id) Promise
    +markAllRead() Promise
  }
  class HomeSidebar {
    +moreOpen boolean
    +toggleMore() void
  }
  class AdminPage {
    +deleteTarget Post?
    +deleteReason string
    +handleDelete() Promise
    +confirmDeleteDialog
  }

  AppContext --> reducer : useReducer
  AppContext --> repository : fetch/hydrate
  TopNav --> NotificationMenu : 普通用户
  NotificationMenu --> repository : markNotificationRead/All
  AdminPage --> repository : deletePost
  HomeSidebar --> State : selectors
  useSimulatedLoading --> AppContext : 读 state.hydrated
  repository ..> admin_delete_post : supabase.rpc
  repository ..> notify_favorite_author : favorites AFTER INSERT
  AdminPage ..> DELETE_POST : dispatch
  TopNav ..> READ_NOTIFICATION : dispatch
```

### 3.6 时序图（sequenceDiagram）
```mermaid
sequenceDiagram
  autonumber
  actor U as 用户
  participant Nav as TopNav
  participant Menu as NotificationMenu
  participant Repo as repository
  participant DB as Supabase

  Note over U, DB: 流程 A：普通用户查看/标记通知（REQ-06 前端）
  U->>Nav: 点击铃铛（普通用户）
  Nav->>Menu: 展开下拉（state.notifications）
  U->>Menu: 点击某条通知
  Menu->>Repo: markNotificationRead(id)
  Repo->>DB: UPDATE notifications SET unread=false
  DB-->>Repo: {ok}
  Menu->>Menu: dispatch READ_NOTIFICATION(id)

  Note over U, DB: 流程 B：收藏触发「被收藏」通知（REQ-06 后端）
  U->>Repo: toggleFavorite(postId, userId)
  Repo->>DB: INSERT favorites(post_id,user_id)
  DB->>DB: notify_favorite_author() AFTER INSERT
  DB->>DB: INSERT notifications(type='favorite', recipient=作者, related_post_id)
  DB-->>Repo: {ok}
  Repo-->>U: {ok, action:'added'}

  Note over U, DB: 流程 C：管理员删帖（REQ-07）
  actor A as 管理员
  A->>Nav: 打开 /admin
  A->>AdminPage: 点击「删除」→ 确认弹窗（normal 必填原因）
  AdminPage->>Repo: deletePost(postId, reason)
  Repo->>DB: RPC admin_delete_post(p_post_id, p_reason)
  DB->>DB: ① INSERT audit_logs(action='删除', target_title)
  DB->>DB: ② DELETE posts（FK 级联清 comments/ratings/favorites/view_dedup/likes）
  DB-->>Repo: storage_url[]（media + acquire.file）
  Repo->>DB: storage.remove(urls)（管理员策略放行删他人文件）
  DB-->>Repo: {ok} | {error}
  Repo-->>AdminPage: {ok, warn?}
  AdminPage->>AdminPage: dispatch DELETE_POST(postId, warn)
  AdminPage-->>A: toast 已删除并清理关联文件
```

---

## 4. 任务列表（有序、含依赖、按实现顺序）

> 分组原则：T01 数据层/后端地基 → T02/T03/T04 三个功能面（仅依赖 T01，可并行）→ T05 管理台删帖前端 + 全量回归（依赖数据层与 UI 面）。
> 验证命令：`npx vitest run --no-file-parallelism`（沙箱防卡死）；`npm run build`。

| 任务 ID | 任务名 | 对应 REQ | 源文件 | 依赖 | 优先级 |
|--------|--------|---------|--------|:---:|:---:|
| **T01** | 数据层与后端能力：迁移 0010 + repository + reducer/AppContext + useSimulatedLoading 真库化 | REQ-03、REQ-06(后端)、REQ-07(后端) | `supabase/migrations/0010_v25_polish.sql`（新）、`src/data/repository.js`、`src/state/reducer.js`、`src/state/AppContext.jsx`、`src/hooks/useSimulatedLoading.js` | — | P0 |
| **T02** | 导航与通知入口：TopNav 移动端去重 + 铃铛全用户 + NotificationMenu + BottomNav 字号 | REQ-02、REQ-06(前端)、REQ-09(管理员标签)、REQ-04(TopNav/BottomNav) | `src/components/TopNav.jsx`、`src/components/NotificationMenu.jsx`（新）、`src/components/BottomNav.jsx` | T01 | P0 |
| **T03** | 首页与侧栏打磨 + 全局样式：品牌区压缩、演示文案、暖金收敛、侧栏折叠、字号、玻璃降级 | REQ-01(首页)、REQ-04(首页/侧栏/卡片)、REQ-08、REQ-09(首页)、REQ-10、REQ-11 | `src/pages/HomePage.jsx`、`src/components/HomeSidebar.jsx`、`src/components/PostCard.jsx`、`src/index.css` | T01 | P1 |
| **T04** | 内容链路页面修复：详情/登录/我的/发布字号与文案、返回兜底 | REQ-01(详情/登录)、REQ-04(详情/我的/发布/上传)、REQ-05、REQ-09(详情) | `src/pages/DetailPage.jsx`、`src/pages/LoginPage.jsx`、`src/pages/ProfilePage.jsx`、`src/pages/PublishPage.jsx`、`src/components/detail/MediaWall.jsx`、`src/components/publish/AutoRecordPanel.jsx`、`src/components/publish/PublishAcquireSection.jsx`、`src/components/publish/PublishMediaSection.jsx`、`src/components/publish/PublishNoticePanel.jsx`、`src/components/publish/PublishTypeTabs.jsx`、`src/components/upload/FileUploader.jsx`、`src/components/upload/UploadPreviewGrid.jsx` | T01 | P1 |
| **T05** | 管理台删帖前端 + 全量测试回归 | REQ-04(AdminPage)、REQ-07(前端)、REQ-09(AdminPage) | `src/pages/AdminPage.jsx`、`src/state/reducer.test.js`、`src/data/repository.test.js`、`src/pages/pages.smoke.test.jsx` | T01、T03、T04 | P1 |

**T01 验收要点**：0010 幂等可重复执行；`admin_delete_post` 非管理员调用被拒、管理员可删且审计保留行 target_post_id 置空、storage 返回 URL 正确；收藏他人 normal 帖产生一条 type='favorite' 未读通知且重复收藏不重复插入；真库下 `useSimulatedLoading` 无固定延时、hydrate 完成前骨架屏、失败兜底不卡死；离线态行为与 v2.4 一致；`npx vitest run --no-file-parallelism` 通过（106/0 基线不破）。
**T02 验收要点**：375px 顶部无「发布/我的」、底部导航可点；1280px 顶部显示发布/我的、底部隐藏；普通用户铃铛+角标可开下拉、单条/全部已读刷新保持；管理员点击铃铛仍跳 /admin；断点切换无跳动。
**T03 验收要点**：首页无「演示原型」、品牌区 ≤120px、首屏见信息流卡片；侧栏默认两卡+「更多」展开/收起；暖金仅评分/热榜；禁用 backdrop-filter 后玻璃卡实底可读；`grep` 无首页侧栏正文类 11/11.5px。
**T04 验收要点**：详情 Toast 无演示后缀、返回兜底（直开详情→首页、发现→详情→返回发现）；登录页生产构建不显示后端告警、dev 离线态显示；全站 grep 无正文类 11/11.5px 残留（徽标豁免）；1280px 无溢出。
**T05 验收要点**：四态可删；normal 弹确认+原因必填、确认前不执行；删后列表消失、真库关联行消失、storage 对象消失、audit_logs 含「删除」；storage 删除失败 warn 提示不误删其他帖；离线演示态删除可用；补测用例后全量 `--no-file-parallelism` 通过。

### 任务依赖图
```mermaid
graph LR
    T01[T01 数据层与后端<br/>0010迁移+repository+reducer+hook] --> T02[T02 导航与通知入口]
    T01 --> T03[T03 首页与侧栏打磨+全局样式]
    T01 --> T04[T04 内容链路页面修复]
    T03 --> T05[T05 管理台删帖+全量回归]
    T04 --> T05
```
> 说明：T01 是唯一地基（RPC/触发器/reducer/hydrated）；T02/T03/T04 只依赖 T01 可并行；T05 依赖 T03/T04（回归需 UI 面已定稿），其删帖前端仅需 T01 的 `deletePost`/`DELETE_POST` 已就绪。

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

1. **通知数据结构（前端形状不变）**：`{ id, at, type, title, desc, unread }`；后端新增 `related_post_id` 仅服务端使用，前端映射可透传可不传。新通知类型 `favorite`（title=「你的内容被收藏了」）。
2. **`state.hydrated` 语义**：初值 false；`HYDRATE` 后 true（含失败兜底）；真库模式所有页面骨架屏统一由 `useSimulatedLoading` 读它驱动，页面**不要**自己维护 loading 定时器。离线演示态忽略该字段。
3. **删帖流程（前后端契约）**：
   - 真库：`repository.deletePost(postId, reason)` → RPC 成功后 `dispatch DELETE_POST`（带 `warn`）；失败只 toast、**本地不动**。
   - 离线：直接 `dispatch DELETE_POST`，不调 repository。
   - storage 文件清理是 **best-effort**：RPC 成功即删行（不可回滚），文件删除失败只 warn；绝不因文件失败把整单判失败。
   - 原因字段：normal 必填；其他状态可选（预填「管理员彻底删除」）。
4. **暖金语义收敛**：`#B08337` / `rgba(240,194,138,…)` 只允许出现在「评分」与「热榜（Top10 排名 + 🔥 标签）」；其余一律青色系 `#2F6274/#3D6E7F/#7AAEC0` 或中性。
5. **演示文案黑名单（全站 grep 零渲染残留）**：`演示原型`、`演示态`、`演示占位`、`演示文案`；登录页告警走 `showDevWarn = !isSupabaseConfigured && (import.meta.env.DEV || import.meta.env.VITE_SHOW_DEV_WARNINGS === 'true')`。
6. **字号基线**：正文 ≥13px、数据/元信息 ≥12px、重要数据（统计值/榜单排名）≥14px；徽标类（角标 `px-2 py-0.5`、头像首字母、序号圆圈、`Tag size="xs"`）豁免，不用为凑数上提。
7. **迁移 0010 幂等**：`create or replace function` / `drop+create policy` / `add column if not exists`；只创建，由主理人 Management API 执行；不修改历史迁移。
8. **测试命令（沙箱坑）**：全量跑必须 `npx vitest run --no-file-parallelism`；页面冒烟测试用 `renderToString`（node 环境）且 mock `supabaseClient isSupabaseConfigured=false`——新增 UI 文本改动时先确认 smoke 断言文本仍在。
9. **写操作统一返回** `{ ok, error? }`（repository 层），UI 层「成功再 dispatch / 失败 toast + 本地不动」是既有模式，新增删帖沿用。

---

## 7. 待明确事项（歧义 / 方案偏离）

| # | 事项 | PRD 默认 | 本方案决策 | 是否需要主理人确认 |
|---|------|---------|-----------|:---:|
| Q1 | 登录页告警环境变量 | `import.meta.env.DEV`，可选 `VITE_SHOW_DEV_WARNINGS`（默认 false） | 采用：`DEV \|\| VITE_SHOW_DEV_WARNINGS==='true'`；Tag 与 Alert 同步受控 | 否（按默认） |
| Q2 | 普通用户通知形态 | 铃铛+下拉（复用 AdminPage 通知样式） | MUI Popover 轻量下拉，样式对齐青色高亮 | 否（按默认） |
| Q3 | 「被收藏」通知实现点 | 「toggleFavorite 成功后 insert」 | **favorites AFTER INSERT 触发器**（同事务原子、前端零改动、天然覆盖所有写入路径）；去重口径=同帖已有未读通知不重复 | 是（实现点偏离 PRD 文字，建议确认） |
| Q4 | 删他人 storage 文件 | RPC + 管理员 storage 删除策略（组合由架构师定） | `admin_delete_post` RPC（事务删行+审计+返回 URL）+ storage「skillhub 管理员删除」策略，双管齐下 | 否（按建议组合） |
| Q5 | 已上架删除确认 | 弹窗+原因必填即可，不要求输入标题 | 统一确认弹窗：normal 原因必填；非 normal 也弹（原因可选，预填默认）防误触 | 是（比「一键删」多一步，安全增强，可回退） |
| Q6 | 删帖审计保留 | 保留审计行，target_post_id 置空 | 审计先写、删帖后置空；RPC 内顺序保证 | 否（按默认） |
| Q7 | 被删帖的通知处置 | 「保留或清理由架构师定」 | 「被收藏」通知经 `related_post_id on delete cascade` 随帖清除；审核通知（无 related_post_id）不受影响保留 | 否（数据一致性自洽） |
| Q8 | 品牌区次 CTA「分享我的经验」 | 未明确 | 压缩为单行横幅时建议仅保留主 CTA「去发现好用的 Skill」，次 CTA 移除（发布入口在导航/底导已充分） | 是（视觉取舍，建议确认） |
| Q9 | `VITE_SHOW_DEV_WARNINGS` 是否写入 `.env.example` | 未明确 | 建议在 `.env.example` 追加注释行（默认不写值，避免误开） | 否（低风险） |

> 除 Q3/Q5/Q8 外，其余均按 PRD 默认直接实施；Q3/Q5/Q8 若主理人维持 PRD 原文，工程师可按「toggleFavorite 后手动 insert」/「非 normal 一键删」/「保留双 CTA」回退，影响面局部。

---

*本文档为 v2.5 增量架构设计与任务分解一体输出；工程师按 T01 → T02/T03/T04（可并行）→ T05 顺序实现。所有 PM 已拍板默认值已落实；三处方案偏离（Q3/Q5/Q8）已在 §7 登记待确认。*
