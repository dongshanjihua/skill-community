# Skill 内享 · v2.4 增量 · 系统设计与任务分解（打磨轮 6 项）

> 文档角色：架构师（高见远 / Bob）
> 适用阶段：v2.4 增量（基于 v2.3 已上线状态，只描述变更）
> 上游输入：`docs/PRD-v2.4-2026-08-11.md`（增量，产品经理许清楚）+ `ARCH-v2.1/2.2/2.3`（架构基线）
> 阅读对象：主理人、工程师（寇豆码）、产品经理、QA
> 范围：REQ-V24-01~06（测试债清理 / 浏览器级 E2E / 上传进度 / 阅读防刷 / 广播已读 / 孤儿文件清理）
> 工作区：`D:/workbuddy-tmp/skill-community-demo/`

---

## 1. 实现方案与框架选型

### 1.1 总体原则

**沿用现有技术栈；新增 3 个 devDependency（jsdom / @testing-library/react / @testing-library/jest-dom），runtime 零新增依赖。**
本轮后端 = **1 个幂等迁移 `0009_polish.sql`**（view_dedup 表 + record_view 去重改造 + 广播 RLS 策略）；前端 = 测试环境配置 + 测试债清理 + FileUploader XHR 直传 + 清理链路 + localStorage 防刷；交付 1 个可复跑 E2E 脚本。所有真写沿用「先真库成功 → 再 dispatch；失败 toast + 本地不动；离线演示态保持原行为」约定。

### 1.2 已拍板决策（主理人采纳 PM 全部默认）

| 决策 | 结论 |
|------|------|
| Q1 测试环境 | pages.smoke 用 **vitest jsdom + MemoryRouter 重写**；reducer.test 删除已移除 API 引用并对齐现有 action |
| Q2 E2E 账号 | **固定测试账号**（.env 或脚本头）+ 时间戳标题；可复跑 |
| Q3 上传进度 | **XHR 直传 Storage REST（方案 A）**：`POST {ref}.supabase.co/storage/v1/object/skillhub/{path}` + `Authorization: Bearer` + `xhr.upload.onprogress` |
| Q4 防刷窗口 | **5 分钟**；前端 localStorage 与后端 interval 常量一致 |
| Q5 anon 防刷 | **前端 localStorage 标记**（尽力而为）；authenticated 服务端严格去重兜底 |
| Q6 撤回清理 | **media 保留（内容留档）+ files 删除** + `acquire.file` 置空 |
| Q7 广播已读 | **补 RLS** 让管理员可标广播已读（drop+create，PG 无 IF NOT EXISTS） |
| Q8 迁移 0009 | 一次包含 view_dedup + record_view 改造 + 广播 RLS |

### 1.3 架构决策

1. **测试环境三层配置**：`package.json` devDeps 增 jsdom/@testing-library；`vite.config.js` 增 `test: { environment:'jsdom', setupFiles }`；新增 `src/test/setup.js`（mock jsdom 缺失 API：`matchMedia`/`scrollTo`/`URL.createObjectURL` 等）。pages.smoke 用 `<MemoryRouter initialEntries>` 包裹 `<App/>`，按当前 react-router 路由断言关键文本。
2. **XHR 直传封装进 repository**：`uploadFileToStorage({ purpose, file, onProgress })` 放 repository（含 Authorization 头、progress 回调、成功返回 `{ok, path, url, error?}`）；FileUploader 只消费进度回调与结果——保持「数据访问层唯一出入口」约定。完成后仍用 `getPublicUrl(path)` 拼 URL（与现有一致）。
3. **清理路径反解**：publicUrl 形如 `https://{ref}.supabase.co/storage/v1/object/public/skillhub/{path}` → `path = url.split('/object/public/skillhub/')[1]`；repository 新增 `removeUploadedFiles(paths)`（`storage.remove`，0006「本人删除」策略已就绪）。
4. **防刷双轨**：后端 `record_view`（0009 改造）对 authenticated 走 `view_dedup` 表去重（`on conflict do update` 滚动窗口）；前端 DetailPage 先查 localStorage（`skillhub.viewed.{postId}`）命中窗口内则跳过调用（anon 尽力而为；authenticated 即使清 localStorage 也被服务端兜底）。
5. **撤回清理语义（Q6）**：撤回 RPC（0007 `withdraw_post`）仍只改 posts.status；**前端 ProfilePage 在撤回成功后**：`storage.remove([acquire.file.path])` + 调 `repository.clearAcquireFile(postId)`（PATCH posts `acquire.file=null`，guard 允许——admin 撤回？不，作者撤回：普通用户 update posts 中 acquire 字段不在 guard 禁改列表 ✅）+ 本地 dispatch WITHDRAW_POST。media 保留（详情页留档展示）。
6. **admin 删帖**：现状前端**无删帖入口**（grep 确认 AdminPage 无 DELETE action）→ 本轮**不新增**删帖；文件全删联动随「删帖功能」P2 一起做（若 Q6 语义需要全删，等未来删帖功能落地时补）。

### 1.4 架构模式

沿用 Provider + reducer + repository 分层；本轮无状态机变化（reducer action 不变），主要是：
- **测试层**：从 SSR renderToString 冒烟 → jsdom + MemoryRouter 语义冒烟；
- **上传层**：FileUploader 内部传输通道从 supabase-js 换 XHR（对外接口不变：value 数组 + onChange + onBusyChange + progress）；
- **清理层**：新增「路径反解 + storage.remove」工具，挂到 removeItem / 发布失败 / 撤回三处。

---

## 2. 文件列表（精确相对路径）

### 2.1 新建文件

| 文件 | 归属需求 | 说明 |
|------|----------|------|
| `supabase/migrations/0009_polish.sql` | V24-04/05 | 幂等：`view_dedup` 表（RLS 收紧无客户端策略）+ `record_view` 去重改造 + notifications 广播 RLS（drop+create） |
| `src/test/setup.js` | V24-01 | vitest setup：`@testing-library/jest-dom` + mock `matchMedia`/`scrollTo`/`URL.createObjectURL`/`ResizeObserver` 等 jsdom 缺失 API |
| `scripts/e2e-cdp.mjs` | V24-02 | CDP 辅助库（从 `cdp-get-errors.mjs` 抽取扩展）：connect/send/evaluate/click/type/waitForText/collectErrors |
| `scripts/e2e-browser.mjs` | V24-02 | E2E 主流程：注册/登录→发布(含敏感词拦截)→admin 审核→评论/评分/收藏→撤回/重提→刷新保持断言；脚本头注释/README 说明 |

### 2.2 修改文件

| 文件 | 归属需求 | 改动点 |
|------|----------|--------|
| `package.json` | V24-01/02 | devDeps 增 `jsdom`、`@testing-library/react`、`@testing-library/jest-dom`；scripts 增 `"test:e2e": "node scripts/e2e-browser.mjs"` |
| `vite.config.js` | V24-01 | 增 vitest 配置：`test: { environment:'jsdom', setupFiles:'./src/test/setup.js' }` |
| `src/pages/pages.smoke.test.jsx` | V24-01 | **重写**：弃用 `view` prop / renderToString；用 jsdom + `<MemoryRouter initialEntries>` + `@testing-library/react` render 断言关键文本（首页 Top10 卡片、发现页、登录、发布、个人页、admin 无权限态、详情页标题） |
| `src/state/reducer.test.js` | V24-01 | 删除 `AUTH_REQUIRED_VIEWS/resolveNavigateView` 导入（:7）与导航 action 断言；对齐现有 action（SET_SEARCH/TOGGLE_FAVORITE/RATE_POST/ADD_COMMENT/MODERATE/SAVE_DRAFT/WITHDRAW_POST/REPUBLISH_POST/READ_NOTIFICATION/READ_ALL_NOTIFICATIONS） |
| `src/data/repository.js` | V24-03/06 | 新增 `uploadFileToStorage({purpose,file,onProgress})`（XHR 直传 + Bearer + progress）、`pathFromPublicUrl(url)`、`removeUploadedFiles(paths)`、`clearAcquireFile(postId)`；`recordView` 保留（后端 0009 去重，前端调用不变） |
| `src/components/upload/FileUploader.jsx` | V24-03/06 | `uploadNow` 改走 `repository.uploadFileToStorage`（progress 写回 inflight）；`removeItem` 对已完成项先 `removeUploadedFiles([path])` 再移本地；item 携带 `storagePath`（url 反解或上传时保存） |
| `src/components/upload/UploadPreviewGrid.jsx` | V24-03 | 进度条已支持 progress（:36-46/:119-123），仅确认 `progress` 语义（0→100 真实百分比） |
| `src/pages/PublishPage.jsx` | V24-06 | `handleSubmit` 失败/被拦（:216-221）时清理**本次上传但未入帖**的文件（收集 form.media + form.file 的 storagePath → `removeUploadedFiles`）；toast 附「已清理本次上传文件」 |
| `src/pages/ProfilePage.jsx` | V24-06 | `handleWithdraw`（:56-67）成功后：若 `post.acquire?.file` 存在 → `removeUploadedFiles([path])` + `clearAcquireFile(postId)` + dispatch；toast「已撤回，Skill 文件已移除，内容留档」 |
| `src/pages/DetailPage.jsx` | V24-04 | `useEffect`（:64-68）加 localStorage 防刷：key `skillhub.viewed.{postId}` 存 timestamp，窗口内跳过，未计过则调 `recordView` 并写入 |
| `src/pages/AdminPage.jsx` | V24-05 | 广播已读后端放开后现有 `markNotificationRead/markAllNotificationsRead`（v2.2 已接）自动对广播生效；仅复核，可能无需改动（或按需微调文案） |
| `src/data/constants.js` | V24-04 | 新增 `VIEW_DEDUP_WINDOW_MS = 5 * 60 * 1000`（与后端 interval 一致）、`VIEW_DEDUP_KEY_PREFIX='skillhub.viewed.'` |

### 2.3 不改动但需复核

| 文件 | 说明 |
|------|------|
| `src/lib/supabaseClient.js` | XHR 直传用 `SUPABASE_URL`/`supabase.auth.getSession()`，复核导出（无需改） |
| `src/state/AppContext.jsx` | 互动真写 v2.2 已接；本轮无新 action |
| `src/state/reducer.js` | 无新 action；`withdraw` 后 `acquire.file` 置空由前端 PATCH + dispatch 覆盖 |
| `README.md` | E2E 运行说明（脚本头注释为主，README 可补一节） |
| `package-lock.json` | 安装新 devDeps 时自动更新 |

---

## 3. 数据结构与接口

### 3.1 类图（Mermaid classDiagram）

```mermaid
classDiagram
    class view_dedup {
        +uuid post_id PK, FK→posts
        +uuid user_id PK, FK→auth.users
        +timestamptz viewed_at
        +primary key(post_id, user_id)
    }
    class record_view {
        +record_view(p_post_id uuid)  // 0009 改造：authenticated 5min 去重，anon 照常+1
    }
    class repository {
        <<static>>
        +uploadFileToStorage({purpose, file, onProgress}) Promise~{ok, path?, url?, error?}~
        +pathFromPublicUrl(url) String
        +removeUploadedFiles(paths) Promise~{ok, error?}~
        +clearAcquireFile(postId) Promise~{ok, error?}~
        +recordView(postId) Promise~{ok, error?}~
    }
    class FileUploader {
        -inflight: Array~{localId, progress, status}~
        +uploadNow(localId, file, mediaType)  // XHR 直传，progress 写回
        +removeItem(key)  // 已完成项 → storage.remove + 本地移除
    }
    class PublishPage {
        +handleSubmit()  // 失败/被拦 → 清理本次未入帖文件
    }
    class ProfilePage {
        +handleWithdraw(postId)  // 成功后 files 清理 + acquire.file 置空
    }
    class DetailPage {
        +viewDedupCheck(postId)  // localStorage 5min 窗口
    }

    repository --> view_dedup : 服务端 definer 读写（RLS 收紧）
    FileUploader --> repository : uploadFileToStorage / removeUploadedFiles
    PublishPage --> repository : removeUploadedFiles（失败清理）
    ProfilePage --> repository : removeUploadedFiles + clearAcquireFile（撤回）
    DetailPage --> repository : recordView（防刷）
```

### 3.2 迁移 0009（幂等，可粘贴执行）——核心 SQL 草案

```sql
-- v2.4 REQ-V24-04/05：阅读防刷 + 广播通知已读
-- 幂等：create table if not exists / create or replace function / drop policy then create
-- 前置：0001-0008 已执行（record_view 为 0008 版，无去重）

-- ---------- 1. view_dedup：去重表（RLS 收紧：不建客户端策略，仅服务端 definer 读写） ----------
create table if not exists public.view_dedup (
  post_id   uuid        not null references public.posts (id) on delete cascade,
  user_id   uuid        not null references auth.users (id) on delete cascade,
  viewed_at timestamptz not null default now(),
  primary key (post_id, user_id)
);

alter table public.view_dedup enable row level security;
-- 不创建任何客户端策略：默认 deny，definer 函数（record_view）可绕过

-- ---------- 2. record_view：改造为 authenticated 5 分钟去重 ----------
create or replace function public.record_view(p_post_id uuid)
returns void
language plpgsql
security definer
set search_path = pg_catalog, public
as $$
declare
  v_user_id uuid := auth.uid();
  v_window  interval := interval '5 minutes';
  v_last    timestamptz;
begin
  if v_user_id is not null then
    -- authenticated：服务端严格去重（Q5 兜底）
    select viewed_at into v_last from public.view_dedup
    where post_id = p_post_id and user_id = v_user_id;
    if v_last is not null and now() - v_last < v_window then
      return;  -- 窗口内已计过，直接返回
    end if;
    perform set_config('app.rpc_system_write', 'on', true);  -- 防 guard 拦 reads 变化
    update public.posts set reads = reads + 1 where id = p_post_id;
    insert into public.view_dedup (post_id, user_id, viewed_at)
    values (p_post_id, v_user_id, now())
    on conflict (post_id, user_id) do update set viewed_at = excluded.viewed_at;
    return;
  end if;
  -- anon：照常 +1（前端 localStorage 尽力而为，服务端不做匿名去重）
  perform set_config('app.rpc_system_write', 'on', true);
  update public.posts set reads = reads + 1 where id = p_post_id;
end;
$$;

revoke all on function public.record_view(uuid) from public;
grant execute on function public.record_view(uuid) to anon, authenticated;

-- ---------- 3. 广播通知已读：管理员可标广播行（drop+create，PG 无 IF NOT EXISTS） ----------
drop policy if exists "notifications 管理员更新广播" on public.notifications;
create policy "notifications 管理员更新广播"
  on public.notifications for update to authenticated
  using (recipient_id is null and public.is_admin())
  with check (recipient_id is null and public.is_admin());
```

### 3.3 XHR 直传协议（方案 A，REQ-V24-03）

```js
// repository.js
export async function uploadFileToStorage({ purpose, file, onProgress }) {
  if (!isSupabaseConfigured || !supabase) return { ok: false, error: '后端未接入' };
  try {
    const path = `${purpose === 'media' ? STORAGE_PATHS.media : STORAGE_PATHS.files}/${randomObjectName(extOf(file.name))}`;
    const { data: sessionData } = await supabase.auth.getSession();
    const token = sessionData?.session?.access_token;
    if (!token) return { ok: false, error: '未登录，无法上传' };
    // 注意：上传 URL 不带 /public（public 是读取端点；写入走 /object/{bucketId}/{path}）
    const url = `${SUPABASE_URL}/storage/v1/object/${STORAGE_BUCKET}/${path}`;
    const result = await new Promise((resolve, reject) => {
      const xhr = new XMLHttpRequest();
      xhr.open('POST', url);
      xhr.setRequestHeader('Authorization', `Bearer ${token}`);
      xhr.upload.onprogress = (e) => {
        if (e.lengthComputable && onProgress) onProgress(Math.round((e.loaded / e.total) * 100));
      };
      xhr.onload = () => {
        if (xhr.status >= 200 && xhr.status < 300) resolve({ ok: true });
        else {
          let msg = `HTTP ${xhr.status}`;
          try { const j = JSON.parse(xhr.responseText); msg = j?.message || j?.error || msg; } catch {}
          reject(new Error(msg));
        }
      };
      xhr.onerror = () => reject(new Error('网络错误'));
      xhr.send(file);
    });
    if (!result.ok) return result;
    const { data } = supabase.storage.from(STORAGE_BUCKET).getPublicUrl(path);
    return { ok: true, path, url: data?.publicUrl ?? '' };
  } catch (e) {
    console.error('[repository] uploadFileToStorage 失败：', e?.message || e);
    return { ok: false, error: e?.message || String(e) };
  }
}
```

### 3.4 清理路径反解与清理链路（REQ-V24-06）

```js
// publicUrl → storage path
// https://{ref}.supabase.co/storage/v1/object/public/skillhub/media/xxx.ext → "media/xxx.ext"
export function pathFromPublicUrl(url = '') {
  const marker = `/object/public/${STORAGE_BUCKET}/`;
  const idx = String(url).indexOf(marker);
  return idx >= 0 ? String(url).slice(idx + marker.length) : '';
}

export async function removeUploadedFiles(paths = []) {
  const valid = paths.map(pathFromPublicUrl).filter(Boolean);
  if (!isSupabaseConfigured || !supabase || !valid.length) return { ok: true };
  try {
    const { error } = await supabase.storage.from(STORAGE_BUCKET).remove(valid);
    return error ? { ok: false, error: error.message } : { ok: true };
  } catch (e) {
    console.warn('[repository] removeUploadedFiles 失败（已吞错）：', e?.message || e);
    return { ok: false, error: e?.message || String(e) };
  }
}

// 撤回时：acquire.file 置空（PATCH posts，guard 允许作者改 acquire）
export async function clearAcquireFile(postId) {
  const { data: row, error: fetchErr } = await supabase.from('posts')
    .select('acquire').eq('id', postId).single();
  if (fetchErr) return { ok: false, error: fetchErr.message };
  const acquire = { ...(row.acquire || {}), file: null };
  const { error } = await supabase.from('posts').update({ acquire }).eq('id', postId);
  return error ? { ok: false, error: error.message } : { ok: true };
}
```

### 3.5 前端防刷（REQ-V24-04）

```js
// constants.js
export const VIEW_DEDUP_WINDOW_MS = 5 * 60 * 1000;  // 与后端 interval 一致
export const VIEW_DEDUP_KEY_PREFIX = 'skillhub.viewed.';

// DetailPage.jsx
useEffect(() => {
  if (!post?.id) return;
  const key = `${VIEW_DEDUP_KEY_PREFIX}${post.id}`;
  const last = Number(localStorage.getItem(key) || 0);
  if (Date.now() - last < VIEW_DEDUP_WINDOW_MS) return;  // 窗口内跳过
  recordView(post.id);                                    // fire-and-forget，失败静默
  try { localStorage.setItem(key, String(Date.now())); } catch {}
}, [post?.id]);
```

### 3.6 E2E 脚本结构（REQ-V24-02）

```mjs
// scripts/e2e-browser.mjs —— 主流程（参考 cdp-get-errors.mjs 的 CDP WS 模式）
// 前置：dev server 已起（vite dev 或 preview，默认 http://localhost:5173）；
//       Edge headless 已开 9223 调试端口；.env 已配 Supabase 真库。
// 账号：E2E_USER/E2E_PASS（默认 e2e_tester / e2e_test_2026），标题加时间戳唯一化。
// 流程：① 登录（或注册）→ ② 发布：先输入敏感词「内部机密」→ 提交被拦（断言 toast）
//       → 改词 → 提交成功 → ③ 切管理员审核通过 → ④ 评论/评分/收藏 →
//       ⑤ 撤回 → 重提 → ⑥ 刷新页面 → 断言全部状态保持。
// 输出：每步 PASS/FAIL；失败打印该步 + 页面 console/runtime 错误（复用 collectErrors）。
```

```mjs
// scripts/e2e-cdp.mjs —— CDP 辅助库
// connect(port=9223) / send(method, params) / evaluate(expr)
// click(selector) / type(selector, text) / waitForText(text, timeout)
// collectErrors() / screenshot(path)（失败取证）
```

---

## 4. 程序调用流程

### 4.1 时序图（Mermaid sequenceDiagram）

```mermaid
sequenceDiagram
    autonumber
    actor U as 用户
    participant FU as FileUploader
    participant Repo as repository
    participant SB as Supabase Storage
    participant PUB as PublishPage
    participant Pro as ProfilePage
    participant Det as DetailPage
    participant DB as Supabase(record_view/view_dedup)
    participant Adm as AdminPage(通知)

    Note over U, DB: 流程一：XHR 直传 + 进度 + 清理
    U->>FU: 选择文件
    FU->>Repo: uploadFileToStorage({purpose, file, onProgress})
    Repo->>Repo: getSession → Bearer token
    Repo->>SB: XHR POST /object/skillhub/{media|files}/{uuid}.ext
    SB-->>Repo: onprogress → onProgress(0→100)（FU 写回 inflight.progress）
    SB-->>Repo: 200 → getPublicUrl(path)
    Repo-->>FU: {ok, path, url}
    FU->>FU: doneItem 携带 storagePath（url 反解）
    U->>FU: 删除已完成项
    FU->>Repo: removeUploadedFiles([storagePath])
    Repo->>SB: storage.remove([path])（0006 本人删除策略放行）

    Note over U, DB: 流程二：发布失败清理
    U->>PUB: 提交 → createPost 失败/被拦
    PUB->>Repo: removeUploadedFiles(本次未入帖的 storagePath 集合)
    Repo->>SB: storage.remove([...])
    PUB-->>U: toast「发布失败：…已清理本次上传文件」；表单保留

    Note over U, DB: 流程三：阅读防刷（record_view）
    Det->>Det: 查 localStorage skillhub.viewed.{id}
    alt 窗口内已计
        Det-->>U: 跳过 recordView
    else 未计过
        Det->>Repo: recordView(post.id)
        Repo->>DB: rpc record_view（authenticated → 查 view_dedup）
        DB-->>Repo: 窗口内有 → return；无 → reads+1 + upsert viewed_at
        Det->>Det: 写 localStorage timestamp
    end

    Note over U, DB: 流程四：撤回清理（media 保留 / files 删除）
    U->>Pro: 撤回
    Pro->>Repo: withdrawPost(postId)（RPC 状态流转）
    Pro->>Repo: removeUploadedFiles([acquire.file 的 path])
    Pro->>Repo: clearAcquireFile(postId)（acquire.file=null）
    Pro-->>U: dispatch WITHDRAW_POST + toast「已撤回，Skill 文件已移除，内容留档」

    Note over U, Adm: 流程五：广播已读（0009 RLS 放开后）
    Adm->>Repo: markAllNotificationsRead()（admin 上下文）
    Repo->>DB: PATCH notifications unread=false（广播行被新策略放行）
    Adm-->>U: 角标清空；刷新后保持
```

### 4.2 关键流程说明

- **XHR 上传**：写入端点用 `{SUPABASE_URL}/storage/v1/object/{bucket}/{path}`（不带 /public）；读取 URL 用 `getPublicUrl`；progress 只在上传阶段真实推进，完成后置 100。
- **发布失败清理**：仅在「本次上传但未入帖」时清理（createPost 成功则不删，帖子已引用）；收集 form.media + form.file 的 storagePath。
- **撤回清理**：RPC 只管 status；文件清理 + acquire.file 置空由前端在 RPC 成功后执行（guard 允许作者改 acquire，不在禁改列表）。
- **admin 删帖**：现状前端无删帖入口 → 不新增；文件全删联动 P2 随删帖功能。
- **E2E**：脚本可复跑（固定账号 + 时间戳标题 + 幂等/可重试）；失败输出明确步骤 + 页面错误。

---

## 5. 任务列表（有序、含依赖、按实现顺序）

> 分组原则：T01 基础设施（0009 迁移 + 测试环境配置）→ T02 测试债清理 → T03 上传进度+清理链路 → T04 阅读防刷+广播已读 → T05 E2E 联调。T02/T03/T04 依赖 T01（统一地基）；T05 依赖 T03/T04（功能就绪后 E2E 才有意义）。

| 任务 ID | 任务名 | 归属文件（源文件） | 依赖 | 优先级 | 验收要点 |
|---------|--------|--------------------|------|--------|----------|
| **T01** | 项目基础设施：0009 迁移 + 测试环境配置 + 常量 | `supabase/migrations/0009_polish.sql`（新：view_dedup + record_view 去重 + 广播 RLS）、`package.json`（devDeps: jsdom/@testing-library/react/@testing-library/jest-dom + test:e2e 脚本）、`vite.config.js`（vitest environment jsdom + setupFiles）、`src/test/setup.js`（新）、`src/data/constants.js`（VIEW_DEDUP_WINDOW_MS/VIEW_DEDUP_KEY_PREFIX） | — | P0 | 0009 幂等可重复执行；登录用户 5 分钟反复 record_view 只 +1、5 分钟后 +1；匿名仍可 +1；管理员可 PATCH 广播通知 unread（RLS 放行）、普通用户不能；`npm test` 在 jsdom 环境可启动（可能仍有 fail，由 T02 清零） |
| **T02** | 测试债清理：pages.smoke 重写 + reducer.test 对齐 | `src/pages/pages.smoke.test.jsx`（重写为 jsdom + MemoryRouter + @testing-library，断言各路由关键文本）、`src/state/reducer.test.js`（删除 AUTH_REQUIRED_VIEWS/resolveNavigateView 导入与导航断言，对齐现有 action） | T01 | P0 | `npm test` **0 失败**；全仓无 `AUTH_REQUIRED_VIEWS/resolveNavigateView/view` prop 引用；用例与当前实现语义一致（非凑数） |
| **T03** | 上传进度真实化 + 清理链路 | `src/data/repository.js`（uploadFileToStorage XHR 直传 + pathFromPublicUrl + removeUploadedFiles + clearAcquireFile）、`src/components/upload/FileUploader.jsx`（XHR 直传 + progress 写回 + removeItem 联动 storage.remove + 携带 storagePath）、`src/components/upload/UploadPreviewGrid.jsx`（progress 真实百分比确认）、`src/pages/PublishPage.jsx`（失败/被拦清理本次文件）、`src/pages/ProfilePage.jsx`（撤回 → files 清理 + clearAcquireFile） | T01 | P0 | 大文件上传进度条真实推进到 100%；上传区删除已完成项 storage 文件消失；发布失败/被拦后本次未入帖文件消失；撤回后 files/ 无该帖文件、media 保留、详情页留档可见、acquire.file 置空；离线态不受影响 |
| **T04** | 阅读防刷前端 + 广播已读复核 | `src/pages/DetailPage.jsx`（localStorage 防刷：窗口内跳过、未计过则 recordView+写入）、`src/pages/AdminPage.jsx`（广播已读后端放开后现有 mark* 生效，复核/微调）、`src/data/constants.js`（防刷常量，若 T01 已加则复核） | T01 | P0 | 同一会话 5 分钟反复打开详情页 reads 只 +1（anon 靠 localStorage，authenticated 靠服务端兜底）；清 localStorage 后重新计数；管理员标广播已读成功、刷新保持；普通用户看不到广播 |
| **T05** | E2E 脚本 + 集成联调 | `scripts/e2e-cdp.mjs`（新：CDP 辅助库）、`scripts/e2e-browser.mjs`（新：主流程 + 断言清单 + 账号/README 注释）、`package.json`（test:e2e 脚本，若 T01 未加则补） | T03、T04 | P1 | 本地起服务 + Edge headless 9223 + 真库配置后可一键复跑；六步流程全过；敏感词拦截断言通过；刷新后状态保持断言通过；失败输出明确步骤与页面错误 |

### 任务依赖图

```mermaid
graph LR
    T01[T01 基础设施<br/>0009迁移+测试环境] --> T02[T02 测试债清理]
    T01 --> T03[T03 上传进度+清理链路]
    T01 --> T04[T04 阅读防刷+广播已读]
    T03 --> T05[T05 E2E 脚本+联调]
    T04 --> T05
```

> 说明：T01 是唯一地基（0009 迁移 + jsdom 环境 + 常量）；T02/T03/T04 仅依赖 T01 可并行；T05 汇合联调（E2E 需上传/防刷/清理已就绪）。若排期紧，T05 可降 P1 由 QA 补跑。

---

## 6. 依赖包列表

**runtime 零新增；devDependencies 新增 3 个（测试环境）：**

```
- react@^18.3.1 / react-dom@^18.3.1: UI 框架
- react-router-dom@^6.30.4: 路由（MemoryRouter 供测试）
- @mui/material@^5.15.20 + @emotion/react@^11.11.4 + @emotion/styled@^11.11.5: 组件库
- @supabase/supabase-js@^2.45.0: Supabase 客户端（auth/db/rpc/storage）
- tailwindcss@^3.4.4 + postcss@^8.4.38 + autoprefixer@^10.4.19: 原子样式
- vite@^5.3.1 + @vitejs/plugin-react@^4.3.1: 构建
- vitest@^4.1.10: 测试框架
- jsdom: 测试 DOM 环境（新增 devDep）
- @testing-library/react: 组件渲染/查询（新增 devDep）
- @testing-library/jest-dom: 断言匹配器（新增 devDep）
```

> 安装后 `package-lock.json` 自动更新；`npm test` 需在 jsdom 环境通过（T02 清零）。

---

## 7. 共享知识（跨文件约定）

- **上传写入端点**：`{SUPABASE_URL}/storage/v1/object/{bucket}/{path}`（不带 /public）；读取端点 `getPublicUrl`（/object/public/...）；两者不可混用。
- **storagePath 携带**：上传完成项内部携带 `storagePath`（`pathFromPublicUrl(url)` 反解或 uploadFileToStorage 返回时直接保存），清理时统一走 `removeUploadedFiles([...])`，禁止在组件内拼 URL。
- **清理时机**：① 上传区手动删除已完成项 → 立即 remove；② 发布失败/被拦 → 清本次未入帖文件（createPost 成功则不删）；③ 撤回 → files 删 + `acquire.file=null` + media 保留（Q6 留档语义）；④ admin 删帖 → 本轮无删帖入口，联动 P2。
- **防刷常量一致性**：`VIEW_DEDUP_WINDOW_MS = 5*60*1000`（前端 localStorage）与后端 `interval '5 minutes'` 必须一致（constants.js 唯一来源）。
- **view_dedup RLS**：表启用 RLS 但**不建客户端策略**（默认 deny），仅 record_view（definer）读写；客户端任何直连 view_dedup 都应被拒。
- **豁免开关**：record_view 内仍走 `app.rpc_system_write`（0008 既有），与 status_transition 语义分离；事务级 set_config(...,true)。
- **测试约定**：pages.smoke 用 `<MemoryRouter initialEntries>` + @testing-library render，断言关键文本而非 SSR 长度；setup.js mock jsdom 缺失 API（matchMedia/scrollTo/ResizeObserver/URL.createObjectURL）。
- **E2E 约定**：固定测试账号 + 时间戳标题；脚本可复跑（幂等/可重试）；失败输出明确步骤 + collectErrors；账号密码放 .env 或脚本头注释，不写死敏感信息到仓库。
- **写函数契约**：统一 `{ok, error?}`，失败不吞错；清理类函数（removeUploadedFiles）失败可吞错（console.warn）不阻塞主流程。
- **离线演示态**：`isSupabaseConfigured=false` 时上传禁用（现有）、recordView 返回 `{ok:false,'后端未接入'}` 且 DetailPage 不写 localStorage（保持演示可测）。

---

## 8. 待明确事项

Q1–Q8 已由主理人按 PM 默认拍板，设计直接采用（见 1.2）。架构师补充说明：

| 项 | 说明 | 处理 |
|----|------|------|
| admin 删帖联动 | 现状前端无删帖入口（AdminPage 无 DELETE action） | 本轮不新增删帖；文件全删联动 P2 随删帖功能 |
| E2E 运行前置 | 需 dev server + Edge headless（9223）+ 真库配置 | README/脚本头注释写明；QA 或主理人本地执行 |
| XHR 直传 CORS | 上传 URL 走 Supabase 项目域，CORS 默认放行 anon/authenticated 头 | 无需改；若遇 CORS 报错检查 Supabase Storage 设置 |
| 上传失败清理 | 失败项重试成功后仍正常入 value；**失败且用户放弃**时残留对象暂不自动清（Q8 未提，P2 定时任务兜底） | 记录在共享约定 |
| 广播已读交互 | AdminPage 现有「全部标记已读」按钮对广播生效（后端放开后）；单条点击广播行亦可标已读 | UI 不变，行为增强 |
| 30 个老测试债 | 本轮 REQ-V24-01 即清零目标（pages.smoke 13 + reducer.test 17） | T02 完成 0 失败 |
| 迁移 0009 执行 | 与 0005-0008 同流程，需主理人通过 Management API 执行（幂等） | 主理人执行 |

---

> 本文档为 v2.4 增量架构设计与任务分解一体输出；工程师按 T01→T02/T03/T04→T05 顺序实现（T02/T03/T04 可并行）。所有决策已按主理人拍板默认值落实；admin 删帖联动与上传失败残留明确 P2。
