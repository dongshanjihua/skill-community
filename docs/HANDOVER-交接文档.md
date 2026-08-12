# Skill 内享 / 技能社区 demo —— 会话交接文档

> 生成：2026-08-12 ｜ 用途：用户更换对话框后，新会话据此无缝接手 ｜ 主理人：齐活林（Qi）

---

## 0. 一句话现状

**一个公司内部的「技能/Skill 分享社区」Web 应用，已接 Supabase 真库、公网可访问，原始任务链 T1-T11 全部闭环，且经过 v2（5 条反馈）/ v2.1（上传媒体）/ v2.2（真库闭环）/ v2.3（敏感词+统计）/ v2.4（打磨轮）五轮迭代，测试全绿（106/0），已 git 存档。**

---

## 1. 关键地址与凭据（新会话第一件事就是对上这些）

| 项 | 值 |
|---|---|
| 项目工作区 | `D:/workbuddy-tmp/skill-community-demo/` |
| 公网部署地址 | `https://81e2efd879db48d2a3bd7da0092db90d.bj7.agentos-app.net`（CloudStudio 沙箱，静态托管，**无 SPA 回退，勿直敲 /admin**，从首页导航进） |
| 本机预览 | `npx vite preview --port 4173 --strictPort`（真库版） |
| Supabase Project URL | `https://mnnbpquftzvosyvepixi.supabase.co`（**注意 ref 是 mnnbpquftzvosyvepixi，s/y 顺序容易抄反**，历史上抄错过一次） |
| Supabase ref | `mnnbpquftzvosyvepixi` |
| anon public key | 在 `.env` 的 `VITE_SUPABASE_ANON_KEY`（可公开，打包进前端） |
| 管理员账号 | 用户名 `admin` / 密码 `Admin@955bfebf`（邮箱 `admin@skillhub.com`，role=admin） |
| 临时 PAT | `sbp_ccbda0fa7ecc36c4dd721810f4b181af905e7e65` —— **全部迁移已跑完，待用户去 Supabase 后台撤销**；新会话跑迁移/管理操作可继续用（未撤销前），用完提醒撤销 |
| 管理 API | `https://api.supabase.com/v1/projects/{ref}/database/query`，Header `Authorization: Bearer <PAT>`，body `{"query": "<SQL>"}` |
| git | 2 commits：`84cb495`（v2.3 baseline）+ `5b5600e`（v2.4）；`.env`/`dist` 已 gitignore |

**注册/登录约定**：App 用「用户名」注册，前端自动拼虚拟邮箱 `<用户名>@skillhub.com`（**不能再用 .local，Supabase 拒绝该域名**）。已建账号：admin、以及 E2E 遗留的 tester 系列（可忽略）。

---

## 2. 项目是什么

- 定位：公司内部同事间的 **Skill 分享社区**（发布经验帖/Skill 安装包，管理员审核上架，可评论/评分/收藏/下载）。
- 技术栈：**Vite + React 18 + MUI + Tailwind CSS + Supabase**（Postgres + Auth + Storage），纯前端 SPA，后端全用 Supabase 能力（RLS + 触发器 + SECURITY DEFINER RPC），**没用 Edge Functions**。
- 视觉基调：克制、温暖、社区感；全站中文；分类图标为自绘 SVG（Icons.jsx）。

---

## 3. 里程碑全景（防止新会话搞不清进度）

| 阶段 | 内容 | 状态 |
|---|---|---|
| 第 1-4 步 | 高保真原型 → 状态管理 → 真路由/真登录 → 数据层去 mock | ✅ |
| 第 5 步 | 接 Supabase 真库 + 端到端验证 + 部署 | ✅ |
| v2 | 用户 5 条反馈：权限门（非管理员不见管理台）、首页数据真实（去写死"10 个"、HomeSidebar 去 seed 假数据）、个人主页编辑（昵称/部门/职位/工号）、分类图标 emoji→SVG、发布页 3 步式重做 | ✅ |
| v2.1 | Skill 文件真实上传（链接/安装包/zip）+ 帖子图片/视频/Live 图 + 发布页"取消"改"返回"（第2/3步回退上一步、第1步退出） | ✅ |
| v2.2 | **真库闭环**：审核（三连写库+审计+通知作者）、评论、评分、收藏（**补了 hydrate 未拉 favorites 的硬缺口**）、草稿、通知已读、撤回/重提（SECURITY DEFINER RPC）全部真写，刷新不丢 | ✅ |
| v2.3 | 敏感词服务端强制校验（绕过前端也拦）、词库管理真写+审计、阅读量真实+1、评分权威聚合 | ✅ |
| v2.4 | **测试债清零（106/0 首次全绿）**、浏览器级 E2E 脚本（test:e2e）、上传进度百分比（XHR 直传）、阅读防刷（5 分钟窗口）、广播通知已读、孤儿文件清理 | ✅ |
| 原始任务链 | `ARCHITECTURE-落地版.md` G 节 T1-T11 —— **11/11 全部闭环**（T5 用 RLS+触发器+RPC 替代原定 Edge Functions；T11 用 CloudStudio 替代 Vercel） | ✅ |

**当前阶段判断**：主干功能 + 工程卫生全部完成，**处于"打磨收尾"状态**，剩余均为 P2 可选（见 §7）。

---

## 4. 关键架构决策与实现（新会话改动前必读）

### 4.1 后端能力全用 Supabase，无 Edge Functions
- **RLS 策略**：10 张表 + 37 条策略，全员最小权限；sensitive_words/audit_logs 仅管理员可读。
- **guard 触发器**（`guard_post_write` / `guard_audit_log_write` / `guard_profile_update` / `guard_notification_update`）：强制业务约束——普通用户不能改 status/身份/统计字段、作者快照自动填、审计 actor 自动填、普通用户改 profile 禁改 role。
- **SECURITY DEFINER RPC**：`withdraw_post`/`republish_post`（撤回/重提）、`record_view`（阅读+1）、`sensitive_hits`（读词库）、`recalc_post_rating`（评分聚合）。
- **关键坑（务必记住）**：
  1. **触发器不会因 SECURITY DEFINER 跳过** → RPC 内 `update posts` 会被 guard 拦 → 必须在 RPC 内 `set_config('app.rpc_system_write'|'app.rpc_status_transition', 'on', true)`（事务级，事务结束自动清除），触发器开头 `current_setting(..., true)='on'` 放行。**普通用户 client 直写仍被挡**（豁免只在 RPC 事务内）。
  2. **guard 是 security invoker** → 触发器里直接 select sensitive_words 会被 RLS 挡成空 → 必须经 `sensitive_hits`（definer）读。
  3. **`CREATE POLICY` 没有 IF NOT EXISTS**（PG 全版本）→ 幂等用 `drop policy if exists + create policy`。
  4. **直插 auth.users 缺 identity 行会登录 500** → 建用户必须走正常 signup 流程（现在已开自动确认邮箱）。

### 4.2 迁移清单（0001-0009 全部已在真库执行，幂等可重跑）
```
0001_init.sql                  8 张核心表 + is_admin()（已修：函数在 profiles 表之后）
0002_contract_alignment.sql    契约对齐
0003_rls_hardening.sql         RLS 加固 + guard 触发器（含 desc→description 改名）
0004_profile_employee_no.sql   profiles 加 employee_no（工号）
0005_posts_media.sql           posts 加 media jsonb
0006_storage_skillhub.sql      bucket skillhub（公开读/认证上传限 media|files 前缀/本人删除）+ 3 策略
0007_rpc_withdraw_republish.sql  撤回/重提 RPC + guard 触发器事务级豁免分支
0008_sensitive_stats.sql       sensitive_hits + guard 重组（双豁免开关）+ record_view + 评分聚合触发器
0009_polish.sql                view_dedup 去重表 + record_view 5min 去重 + 广播已读 RLS
```
执行方式：`SUPA_PAT=<PAT> node scripts/run-migration.mjs supabase/migrations/000N_xxx.sql`

### 4.3 前端结构要点
- `src/data/repository.js`：**唯一数据访问层**（所有读写经它；写函数统一 `{ok, data?, error?}`，失败不吞错；读失败回落 seed 不抛错）
- `src/state/AppContext.jsx`：状态中枢（hydrate 9 项含 favorites；双轨模式=真库成功→再 dispatch；`navigate`/`openPost` 已暴露——**历史 bug：曾漏暴露导致按钮无反应**）
- `src/state/selectors.js`：纯函数（hotScore=favs+reads+ratingCount；参与部门=normal 帖 author.dept 去重；**不依赖 p.hot 字段**，真库触发器强制 hot=false）
- `src/lib/useAuth.jsx`：user 含 id/username/display_name/dept/title/employee_no/role + refreshProfile；**角色判断唯一入口 = `useAuth().user?.role === 'admin'`**
- 发布页 `src/pages/PublishPage.jsx`：3 步式 + 顶栏"返回"（第2/3步回退上一步保留内容、第1步退出）+ 步骤2媒体区（FileUploader）+ 步骤3获取区（链接/安装包，仅经验贴隐藏）
- 上传：`src/components/upload/FileUploader.jsx`（XHR 直传 + onProgress 百分比 + onBusyChange 拦截提交；输出已完成对象数组）

---

## 5. 常用命令（新会话直接用）

```bash
cd "D:/workbuddy-tmp/skill-community-demo"

# 测试（全绿基线：106 过 / 0 失败）
node ./node_modules/vitest/vitest.mjs run --reporter=dot

# 构建（⚠️ 沙箱 fs.rmSync 被劫持，默认清 dist 会挂；要么加 --emptyOutDir=false，
# 要么先 PowerShell 删：Remove-Item -LiteralPath "D:\workbuddy-tmp\skill-community-demo\dist" -Recurse -Force -Confirm:$false）
npm run build -- --emptyOutDir=false

# 本机真库预览
npx vite preview --port 4173 --strictPort

# 浏览器级 E2E（需 4173 在跑 + 无头 Edge 9223）
npm run test:e2e
# 无头 Edge： "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe" --headless=new --remote-debugging-port=9223 --user-data-dir=D:/workbuddy-tmp/edge-profile --no-first-run --disable-gpu about:blank

# 跑迁移（管理 API）
SUPA_PAT=<PAT> node scripts/run-migration.mjs supabase/migrations/000N_xxx.sql

# git（仓库已 init）
git add -A && git -c user.name="skillhub" -c user.email="skillhub@local" commit -m "..."
```

**环境**：npm/node 用系统默认即可；Python venv 在 `C:/Users/Administrator/.workbuddy/binaries/python/envs/default/`（扫码/脚本用）。VS Code 在 `D:/Microsoft VS Code/bin/code.cmd`（用户偏好：文档交付主动用它打开）。

---

## 6. 团队协作方式（新会话接手工作必须走 SOP）

- 每次新任务：**主理人（齐活林）亲自 `TeamCreate` 建团队**（如 `software-skill-community-v3`），然后按 **PM 许清楚（PRD）→ 架构高见远（ARCH+任务分解）→ 工程师寇豆码（实现）→ QA 严过关（验收，路由判定 Engineer/QA/NoOne）** 顺序流转，跨成员消息必须经主理人中转。
- 子代理命名铁律：`name` 与 `subagent_type` 都用 Agent ID：`software-product-manager` / `software-architect` / `software-engineer` / `software-qa-engineer`。
- 文档惯例：每轮产出落盘 `docs/PRD-vX/ARCH-vX/QA-vX-YYYY-MM-DD.md`。
- 质量关卡：工程师必须全局一致性审查（IS_PASS YES）→ QA 独立验收 NoOne 才可部署。
- **注意**：切换会话后团队上下文会丢，需重建；工程师可能"完成但不回传报告"，**务必查磁盘核实落盘**。

---

## 7. 待办清单（按优先级）

### 🔴 用户待办（需要用户动手）
1. **撤销 Supabase 临时 PAT** `sbp_...`（Supabase → Account Settings → Access Tokens → Revoke）。我这边真库迁移已全部跑完，撤销前新会话还能复用。
2. **参考站发布页截图**（Q4，一直欠着）：打开 `https://f96a850229e7452c9d6c62c7e1d5f8d0.sh4.agentos-app.net/` 的发布页截图 → 把发布页"步骤3 字段 + 发布须知文案"从占位微调成参考站原样（IA 骨架已定稿，只微调文案）。

### 🟡 P2 可选（新会话可直接做）
- **admin 删帖功能**：前端目前无删帖入口；做时需联动清理 storage 文件（P2 随删帖）
- **E2E 脚本鲁棒性**（QA Known Issue）：`scripts/e2e-browser.mjs` 建议 `cdp.connect()` 后加 `localStorage.clear();sessionStorage.clear()` 或用一次性 `--user-data-dir`（Edge profile 残留 session 会导致 navigate('/login') 被自动登回跳首页；源码本身正常）
- 广播通知 markAll 对广播行的已读复核
- record_view 防刷加强（会话级/限流）

### ⚪ 收尾提醒
- 30 个老测试债已清零；后续每轮保证**不新增失败**（基线 106/0）

---

## 8. 用户偏好（跨会话，务必遵守）

- 称呼用户「**兄弟**」；风格**沉稳克制、大白话、少术语**（用户自认电脑基础薄弱）。
- 文档类交付**落盘文件 + 用 `D:/Microsoft VS Code/bin/code.cmd` 打开**（不要只贴对话让他复制）；审阅/分析类才直接对话呈现。
- 成果偏好可落地、可编辑、可直接打开；移动端/网页原型要能真机看（部署公网 + 二维码）。
- 下载/工具一律 D 盘，不写 C 盘临时目录。
- 判断标准：用户说"发给我看/你直接说"→对话内呈现；"做个文档/写下来"→落文件+开 VS Code。

---

## 9. 一句话给新会话的启动提示

> 项目已交付完成（T1-T11 闭环 + 五轮迭代 + 测试全绿 + git 存档），用户换新对话继续协作。接手时：① 读本文件对上状态；② 若用户有新需求，走 SOP 建团队按 PM→架构→工程师→QA 流程执行；③ 部署/迁移用 .env 与 PAT（待用户撤销）；④ 用户唯一的欠账是参考站发布页截图（Q4），其余全在 P2 清单。
