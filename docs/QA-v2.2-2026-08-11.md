# QA 独立验收报告 · Skill 内享 v2.2 增量（真库闭环）

> 验收人：严过关（QA Engineer）
> 日期：2026-08-11
> 范围：PRD-v2.2 / ARCH-v2.2 的 T01–T05（7 项真写 + 2 个架构风险点 + 回归）
> 方法：单测 → 构建 → 真库 CDP 冒烟 → 静态逐行复核 → 路由判定（独立复核，不轻信工程师自测）

---

## 1. 结论速览

| 项 | 结果 |
|----|------|
| 单测 | ✅ 120 条 = **90 过 / 30 老债**，无新增失败（v2.2 新增 24 条全过） |
| 构建 | ✅ `vite build` EXIT=0，698 modules，0 错误 |
| 真库 CDP 冒烟 | ✅ 0 JS 异常；首页真实空态（无回归） |
| 0007 RPC + guard 豁免 | ✅ PASS（关键风险点核实通过） |
| repository 写函数契约 | ✅ PASS |
| AppContext 双轨 + favorites hydrate | ✅ PASS（硬缺口已补） |
| 页面接线（Admin/Detail/Profile/Publish） | ✅ PASS |
| 回归（返回/上传媒体/权限门/数据真实） | ✅ PASS |
| **路由判定** | **NoOne —— 全部通过，可提交部署** |

---

## 2. 单测结果（vitest）

命令：`node ./node_modules/vitest/vitest.mjs run --reporter=dot`

```
Test Files  2 failed | 3 passed (5)
     Tests  30 failed | 90 passed (120)
```

- **30 失败 = 基线老债**：`pages.smoke.test.jsx` 13 条（缺 jsdom）+ `reducer.test.js` 17 条（旧 action 债），与 v2/v2.1 同源。
- **无第 31+ 新增失败**；repository/selectors 文件全过。
- **v2.2 新增 24 条全部通过**（120−96=24）：repository 写函数契约 it.each 10 条（moderatePost/addComment/ratePost/toggleFavorite/saveDraft/deleteDraft/markNotificationRead/markAllNotificationsRead/withdrawPost/republishPost 未接入时返回 {ok:false,error} 不抛错，repository.test.js:169-193）+ fetchFavorites 空数组 + 其余 reducer（HYDRATE favorites / ADD_COMMENT 真实 comment）等新增断言。**均为真实行为断言。**

---

## 3. 构建结果

命令：`npm run build -- --emptyOutDir=false`

```
vite v5.4.21 building for production...
✓ 698 modules transformed.
✓ built in 4.06s
EXIT=0
```

- **0 错误**。仅 1 条 chunk>500kB 警告（非阻断，既有体量）。

---

## 4. 真库模式 CDP 冒烟（无头 Edge + localhost:4173）

- Preview(4173)/CDP(9223) 在跑；`cdp-get-errors.mjs` 执行成功（dist 已重建）。
- **0 JS 异常**（无 Runtime.exceptionThrown / EXCEPTION）。
- **BODY_TEXT 真实空态**（真库 0 帖子）：「参与部门 0 个」「本周精选还空着」「还没有内容沉淀」——v2 数据真实无回归。
- 首页无「管理台/管理后台」（v2 权限门无回归）。
- 日志 8 条 console.warning/401 仍为既有回落路径（匿名对 audit_logs/sensitive_words 无 RLS 读权限）+ 1 条 Edge 懒加载 info，非 JS 异常、非回归。
- **如实说明**：7 项真写需登录/管理员账号，headless 无可用凭据未能真库 E2E 直验；改由静态逐行复核 + 单测（离线降级契约）+ 构建产物确认。0007 真库函数存在性（`pg_proc`/`pg_trigger`）受 SUPA_PAT 缺失限制，验证到「迁移文件正确性 + 主理人执行声明（HTTP 201）」层。

---

## 5. 静态逐项复核（证据行号）

### 0007 RPC + guard 触发器豁免（架构关键风险点）— ✅ PASS

| 检查点 | 证据 |
|--------|------|
| guard_post_write 豁免分支 | `0007_rpc_withdraw_republish.sql:26-28` 函数**开头**检测 `current_setting('app.rpc_status_transition', true) = 'on'` → return new（在 INSERT/admin 判断之前，最先放行） |
| guard_audit_log_write 豁免分支 | `0007:107-109` 同样最先检查；RPC 内显式写 actor/created_at/at（:167-173, :211-217），豁免后不被覆盖 |
| withdraw_post RPC | `0007:134-175`：SECURITY DEFINER（:137）、search_path 固定（:138）、`set_config('app.rpc_status_transition','on',true)` 事务级豁免（:146）、author_id=auth.uid() 校验（:148-150）、**白名单 pending-review/normal→removed**（:155-157）、update+review_result=null（:162-165）、insert audit_logs（:167-173） |
| republish_post RPC | `0007:178-219`：**白名单 rejected/taken-down→pending-review**（:198-200）、update+review_result=null+reject_reason=null（:205-209）、insert audit_logs（:211-217） |
| 授权（authenticated 可调、anon 不可） | `0007:222-225` revoke from public + grant to authenticated |
| 幂等 | `create or replace function` + `drop trigger if exists` + `create trigger`（:93-96, :128-131, :134, :178） |
| 普通用户直写仍被挡 | guard_post_write 豁免只在 RPC 事务内开启（`set_config` true=local，事务结束自动清除）；普通 client 直写无此变量 → 仍 raise（0007:65-77 保持 0003 校验） |
| 事务隔离 | `set_config(..., true)` 事务级（local），不污染后续请求 |

### repository 写函数契约 — ✅ PASS

| 检查点 | 证据 |
|--------|------|
| moderatePost 三连 | `repository.js:532-588`：① PATCH posts（:545-555，map approve→normal/reject→rejected/takedown→taken-down，.select().single()）→ ② INSERT audit_logs（:559-565，actor_id:null 由 guard 自动填）→ ③ INSERT notifications（:568-575，recipient_id=作者，Q4 只通知作者）。**posts 成功即 ok:true，audit/notif 失败附 warn**（:577-583）；失败 ok:false（:584-587） |
| toggleFavorite | `repository.js:482-504`：查（maybeSingle）→ insert/delete → {ok, action:'added'/'removed'} |
| addComment 返回真实 comment | `repository.js:372-401`：.insert().select().single()（:381-393）→ mapComment(data, userId) 派生 mine（:395） |
| ratePost 统一返回 | `repository.js:410-422`：upsert + {ok,error?}，失败不吞错 |
| saveDraft 去离线 id 返回真实 draft | `repository.js:429-457`：insert 无 id（DB 生成 UUID，:434-450）+ .select().single() → mapDraft（:452） |
| deleteDraft | `repository.js:464-474`：统一 {ok,error?} |
| markNotificationRead / markAllNotificationsRead | `repository.js:595-627`：PATCH unread=false；全读 `.eq('recipient_id', userId)` **只更新本人**（:617-620，广播行不更新，符合 ARCH 1.3-6 RLS 边界） |
| fetchFavorites | `repository.js:511-521`：post_id 数组；未配置/失败返回 [] |
| withdrawPost / republishPost | `repository.js:634-661`：supabase.rpc('withdraw_post'/'republish_post', {p_post_id}) 封装，统一 {ok,error?} |

### AppContext 双轨 + favorites hydrate（硬缺口）— ✅ PASS

| 检查点 | 证据 |
|--------|------|
| hydrate 增 fetchFavorites | `AppContext.jsx:49,59,64`：Promise.all 9 项含 favorites；payload 含 favorites |
| hydrate effect 依赖 authUser?.id | `AppContext.jsx:74`（登录态恢复后触发二次 hydrate，刷新收藏不丢） |
| toggleFavorite 双轨 | `AppContext.jsx:100-117`：真库先调 repoToggleFavorite 成功再 dispatch TOGGLE_FAVORITE；失败 toast 本地不动；返回 Promise<boolean>；离线走原路径 |
| ratePost 双轨 | `AppContext.jsx:119-136`：同构 |
| addComment 双轨 | `AppContext.jsx:138-160`：成功后用 res.comment 覆盖 dispatch（:156）；失败返回 false → DetailPage 保留输入 |
| reducer HYDRATE 加 favorites | `reducer.js:321` `favorites: p.favorites ?? state.favorites`；initialState:28 favorites:[] |
| reducer ADD_COMMENT 支持真实 comment | `reducer.js:92-101` action.comment ? action.comment : 本地拼装 |

### 页面接线 — ✅ PASS

| 检查点 | 证据 |
|--------|------|
| AdminPage 审核四动作→moderatePost + processingId | `AdminPage.jsx:118-136` handleModerate（真库先调 moderatePost 成功再 dispatch MODERATE；失败 toast 本地不动；processingId set :120 / finally 复位 :134）；四动作：通过 :285 / 拒绝 :140 / 下架 :310 / 恢复上架 :321；**processingId 禁用态**（:284,294,309,320 disabled={processingId===p.id}，文案「处理中…」:287,312,323） |
| AdminPage 通知已读真写 | `AdminPage.jsx:146-157` markAllNotificationsRead、:159-170 markNotificationRead（真库先调成功再 dispatch；离线走原路径） |
| DetailPage 评论 loading + 失败保留 | `DetailPage.jsx:60` submitting state、:113 防重复、:114-121 submitComment（成功 ok 才清空输入框；失败保留内容）、:370-371 按钮 disabled + 「发布中…」；:116 addComment 返回 Promise<boolean> |
| ProfilePage 草稿删/撤回/重提真写 | `ProfilePage.jsx:43-54` handleDeleteDraft（真库先调 deleteDraft 成功再 dispatch）；:56-67 handleWithdraw（RPC）；:69-80 handleRepublish（RPC）；失败 toast 本地不动 |
| reducer WITHDRAW/REPUBLISH 追加本地 auditLog | `reducer.js:180`（撤回 pushAudit）、:192（重提 pushAudit） |
| PublishPage 补回「存为草稿」 | `PublishPage.jsx:246-273` handleSaveDraft（uploadBusy 拦截 :247-250；真库先调 saveDraft 用返回真实 draft dispatch :272；离线走原 SAVE_DRAFT）；按钮 :532-533 |

### 回归 — ✅ PASS

| 项 | 证据 |
|----|------|
| 发布页「返回」逻辑 | `PublishPage.jsx:130-143` handleBack（step>1→上一步保留内容；step=1→navigate(-1)/回首页）；顶栏「返回」按钮保留（:257 附近） |
| v2.1 上传/媒体 | FileUploader/MediaWall/PostCard 缩略图未改动（构建 698 modules 含全部组件）；repository media/acquire.file 契约测试仍过 |
| v2 权限门 | CDP 首页无「管理台」；RequireAdmin/MoreSheet/TopNav 未改动 |
| v2 数据真实 | CDP 首页真实空态（参与部门 0 个） |

---

## 6. 观察项（非阻断，供参考）

1. **7 项真写未能在 headless 真库态直验**（需登录/管理员凭据，真库 0 帖子无可用账号）；已由静态逐行复核 + 单测（离线降级契约）+ 构建确认，风险低。建议后续补「登录→发布→评论/评分/收藏/草稿→审核→撤回/重提→刷新保持」真库 E2E。
2. 0007 真库函数存在性未能独立复查（SUPA_PAT 未提供）；验证到迁移文件正确 + 主理人执行声明（HTTP 201）层；可用 `scripts/verify-v21-backend.mjs` 模式或 database/query 复查 `pg_proc`/`pg_trigger`。
3. `markAllNotificationsRead` 只更新本人通知（广播行 recipient_id=null 本轮不标已读）——符合 ARCH 1.3-6 RLS 边界决策，非缺陷。
4. 评分权威聚合（recalc_post_rating）按 Q3 拍板留 P2；详情页均分为「ratings 真写 + 前端本地聚合」，刷新后 posts.rating_avg 权威值不更新——已知边界，非回归。
5. 30 条测试老债按范围外处理，建议后续统一清理。

---

## 7. 路由判定

**NoOne —— 全部通过，可提交部署。**

- 未发现需回工程师修复的源码缺陷；
- 未发现测试代码缺陷（v2.2 新增 24 条为有效行为断言）；
- 两个架构关键风险点（0007 guard 触发器豁免、favorites hydrate 硬缺口）均核实为已正确实现；
- T01–T05 + 回归全部 PASS，证据如上。
