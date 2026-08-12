# QA 独立验收报告 · Skill 内享 v2.3 增量（敏感词服务端校验 + 词库真写 + 统计真实）

> 验收人：严过关（QA Engineer）
> 日期：2026-08-11
> 范围：PRD-v2.3 / ARCH-v2.3 的 REQ-V23-01~04（含三个实现层关键坑）+ 回归
> 方法：单测 → 构建 → 真库 CDP 冒烟 → 静态逐行复核 → 路由判定（独立复核，不轻信工程师自测）

---

## 1. 结论速览

| 项 | 结果 |
|----|------|
| 单测 | ✅ 127 条 = **97 过 / 30 老债**，无新增失败（v2.3 新增 7 条全过） |
| 构建 | ✅ `vite build` EXIT=0，698 modules，0 错误 |
| 真库 CDP 冒烟 | ✅ 0 JS 异常；首页真实空态（无回归） |
| REQ-V23-01 敏感词服务端强制 | ✅ PASS（坑① 正确处理） |
| REQ-V23-02 词库管理真写 | ✅ PASS |
| REQ-V23-03 阅读量真实计数 | ✅ PASS（坑② 正确处理） |
| REQ-V23-04 评分权威聚合 | ✅ PASS（坑③ 正确处理） |
| 回归（v2.2 闭环 / v2.1 上传媒体 / v2 权限门与数据真实 / 发布页返回） | ✅ PASS |
| **路由判定** | **NoOne —— 全部通过，可提交部署** |

---

## 2. 单测结果（vitest）

命令：`node ./node_modules/vitest/vitest.mjs run --reporter=dot`

```
Test Files  2 failed | 3 passed (5)
     Tests  30 failed | 97 passed (127)
```

- **30 失败 = 基线老债**：`pages.smoke.test.jsx` 13 条（缺 jsdom）+ `reducer.test.js` 17 条（旧 action 债），与 v2/v2.1/v2.2 同源。
- **无第 31+ 新增失败**；repository/selectors 文件全过。
- **v2.3 新增 7 条全部通过**（127−120=7）：repository 写函数契约 it.each 从 10 条扩至 13 条（新增 addSensitiveWord/removeSensitiveWord/recordView，repository.test.js:184-186）+ 其余新增断言。**均为真实行为断言（未接入后端时返回 {ok:false,error} 不抛错）。**

---

## 3. 构建结果

命令：`npm run build -- --emptyOutDir=false`

```
vite v5.4.21 building for production...
✓ 698 modules transformed.
✓ built in 3.88s
EXIT=0
```

- **0 错误**。仅 1 条 chunk>500kB 警告（非阻断，既有体量）。

---

## 4. 真库模式 CDP 冒烟（无头 Edge + localhost:4173）

- Preview(4173)/CDP(9223) 在跑；`cdp-get-errors.mjs` 执行成功（dist 已重建）。
- **0 JS 异常**（无 Runtime.exceptionThrown / EXCEPTION）。
- **BODY_TEXT 真实空态**（真库 0 帖子）：「参与部门 0 个」「本周精选还空着」「还没有内容沉淀」——v2 数据真实无回归。
- 首页无「管理台/管理后台」（v2 权限门无回归）。
- 日志 9 条 console.warning/401 仍为既有回落路径（匿名对 audit_logs/sensitive_words 无 RLS 读权限）+ 2 条 Edge 懒加载 info，非 JS 异常、非回归。
- **如实说明**：4 需求真库行为（敏感词拦截/词库增删/阅读+1/评分聚合）需登录/管理员凭据或写操作，headless 无可用账号未能真库 E2E 直验；改由静态逐行复核（三坑逻辑）+ 单测（离线降级契约）+ 构建产物确认。0008 真库函数/触发器存在性受 SUPA_PAT 缺失限制，验证到「迁移文件正确性 + 主理人执行声明（HTTP 201 + 复查存在）」层；`scripts/verify-v23-backend.mjs` 可供后续复查。

---

## 5. 静态逐项复核（证据行号）

### REQ-V23-01 敏感词服务端强制校验 — ✅ PASS（坑① 正确处理）

| 检查点 | 证据 |
|--------|------|
| sensitive_hits 为 security definer 读词库（坑① 关键） | `0008_sensitive_stats.sql:16-33`：`security definer`（:19）+ search_path 固定（:20），for 循环读 `public.sensitive_words`（:26）——definer 绕过 RLS「仅管理员读取」，普通用户上下文能读到真词库 |
| sensitive_hits 授权 | `0008:35-36` revoke public + grant authenticated（anon 无 posts INSERT/UPDATE 策略，最小授权） |
| guard_post_write 豁免分支最前（status_transition OR system_write） | `0008:50-52` 函数开头 `current_setting('app.rpc_status_transition', true)='on' or current_setting('app.rpc_system_write', true)='on'` → return new（先于一切检测） |
| INSERT 非 admin 敏感词 raise | `0008:57-65` `if not public.is_admin()` 调 sensitive_hits(title||summary||body||tags)，命中 `raise exception '内容命中敏感词：%'` |
| is_admin 跳过（INSERT + UPDATE） | `0008:57`（INSERT 非 admin 才检测）；:92（admin 分支 return new） |
| 作者更新分支敏感词检测 | `0008:97-103` 更新路径先敏感词检测再字段保护检查 |
| republish_post 显式校验（豁免跳过 guard 后补最后防线） | `0008:169-176` update 前显式 sensitive_hits 校验，命中 raise |
| 校验字段范围 | title+summary+body+tags（:59-61, :98-100）；link/zip 不校验（Q1） |
| 幂等 | create or replace function + drop/create trigger（:137-140） |

### REQ-V23-02 敏感词库管理真写 — ✅ PASS

| 检查点 | 证据 |
|--------|------|
| repository addSensitiveWord | `repository.js:669-699`：写 sensitive_words（:676-680）+ audit_logs「词库更新」（:689-693）；**unique 冲突转「已在词库中」**（:683-684）；统一 {ok, warn?, error?} |
| repository removeSensitiveWord | `repository.js:706-724`：DELETE sensitive_words（:712）+ audit_logs「词库更新·移除」（:714-718） |
| AdminPage 增删真库先调成功再 dispatch | `AdminPage.jsx:180-195` handleAddWord（真库先调 addSensitiveWord 成功再 dispatch ADD_SENSITIVE_WORD；失败 toast 本地不动；离线走原路径）；:197-208 handleRemoveWord 同构 |
| 重复词提示 | repository unique 冲突 → res.error「已在词库中」→ AdminPage toast（:190, :204） |
| 审计闭环（Q6） | add/remove 均 INSERT audit_logs（admin 写审计 RLS 已放行 + guard 自动填 actor） |

### REQ-V23-03 阅读量真实计数 — ✅ PASS（坑② 正确处理）

| 检查点 | 证据 |
|--------|------|
| record_view RPC definer + system_write 豁免（坑②） | `0008:198-208`：`security definer`（:201）+ `set_config('app.rpc_system_write','on',true)` 事务级豁免（:205）→ `update posts set reads=reads+1`（:206）——防 guard 拦 reads 变化 |
| record_view 授权（无需登录） | `0008:210-211` revoke public + grant anon, authenticated（Q2） |
| repository.recordView | `repository.js:732-742`：supabase.rpc('record_view', {p_post_id})；失败 console.warn 静默（:739），返回 {ok,error?} |
| DetailPage mount fire-and-forget | `DetailPage.jsx:64-68` useEffect 依赖 post?.id，`recordView(post.id)` 不 await、失败静默不 toast |

### REQ-V23-04 评分权威聚合 — ✅ PASS（坑③ 正确处理）

| 检查点 | 证据 |
|--------|------|
| recalc_post_rating definer + system_write 豁免（坑③） | `0008:214-239`：`security definer`（:217）+ `set_config('app.rpc_system_write','on',true)`（:226）——防 guard 拦 rating_avg 变化 |
| 双写镜像列 | `0008:232-236`：`rating_avg = v_avg`（权威）+ `rating = v_avg`（0002 兼容镜像，repository 读此值）+ `rating_count = v_cnt` |
| 聚合口径 | `0008:228-230` `round(coalesce(avg(value),0),1)` + count(*) |
| DELETE 兼容 | `0008:225` `coalesce(new.post_id, old.post_id)` |
| AFTER 触发器 | `0008:241-244` after insert or update or delete on ratings for each row；:247 revoke all from public（仅系统调用） |
| 前端直读 | mapPost 已映射 rating/ratingCount 镜像（repository.js:50-51），聚合后自然真实；reducer RATE_POST 本地重算保留为即时反馈（Q3 决策） |

### 回归 — ✅ PASS

| 项 | 证据 |
|----|------|
| v2.2 真写闭环 | moderatePost/withdraw/republish/toggleFavorite 等函数未破坏（build 通过；repository 写函数契约 13 条仍全过） |
| v2.1 上传/媒体 | FileUploader/MediaWall/PostCard 未改动（698 modules 含全部组件） |
| v2 权限门/数据真实 | CDP 首页无「管理台」+ 真实空态 |
| 发布页返回 | PublishPage handleBack 未改动（本轮仅改 :218-220 拦截文案） |
| PublishPage 拦截文案 | `PublishPage.jsx:218-220` toast「发布失败：内容命中敏感词：xx」（服务端 error 天然带命中词）；本地 detectSensitiveWords 即时检测保留（:103） |

---

## 6. 观察项（非阻断，供参考）

1. **4 需求真库行为未能 headless 直验**（需登录/管理员/写操作凭据）；已由静态逐行复核（三坑逻辑）+ 单测 + 构建确认，风险低。建议后续补真库 E2E：绕过前端 insert 敏感词被拒 → 管理员增删词刷新保持 → 打开详情 reads+1 → 多人评分后 rating_avg 聚合。
2. 0008 真库函数/触发器存在性未能独立复查（SUPA_PAT 未提供）；验证到迁移文件正确 + 主理人执行声明（HTTP 201 + 复查存在）层；可用 `scripts/verify-v23-backend.mjs` 或 database/query 复查 `pg_proc`/`pg_trigger`。
3. repository.test.js 中写函数契约 describe 命名仍为「v2.2」（内容已扩至 13 个写函数含 v2.3 新增）——仅命名小瑕疵，断言正确，不影响行为。
4. record_view 防刷量（会话内去重/时间窗口）按 Q2 拍板留 P2；服务端拦截 Alert 高亮命中词按 Q7 留 P2。
5. 30 条测试老债按范围外处理，建议后续统一清理。

---

## 7. 路由判定

**NoOne —— 全部通过，可提交部署。**

- 未发现需回工程师修复的源码缺陷；
- 未发现测试代码缺陷（v2.3 新增 7 条为有效行为断言）；
- 三个实现层关键坑（guard invoker 需 definer 读词库、record_view 与评分聚合需 system_write 豁免）均核实已正确实现；
- REQ-V23-01~04 + 回归全部 PASS，证据如上。
