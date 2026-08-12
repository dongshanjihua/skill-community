# Skill 内享 · v2.2 增量 · 系统设计与任务分解（补齐真库闭环）

> 文档角色：架构师（高见远 / Bob）
> 适用阶段：v2.2 增量（基于 v2.1 已上线状态，只描述变更）
> 上游输入：`docs/PRD-v2.2-2026-08-11.md`（增量，产品经理许清楚）+ `docs/ARCH-v2.1-2026-08-11.md`（架构基线）
> 阅读对象：主理人、工程师（寇豆码）、产品经理、QA
> 范围：REQ-V22-P0-01~07（审核/评论/评分/收藏/草稿/通知已读/撤回重提 真写闭环）
> 工作区：`D:/workbuddy-tmp/skill-community-demo/`

---

## 1. 实现方案与框架选型

### 1.1 总体原则

**沿用现有技术栈（Vite + React 18 + MUI + Tailwind + `@supabase/supabase-js`），无新增第三方依赖。**
本轮后端新增 = **1 个迁移文件 `0007_rpc_withdraw_republish.sql`**（撤回/重提 SECURITY DEFINER RPC + 两个 guard 触发器的 RPC 豁免分支）；其余全部为前端 repository / AppContext / 页面接线改造。所有「真写」沿用 v2 createPost 确立的约定：**先真库成功 → 再 dispatch 本地；失败 toast + 本地不动；离线演示态保持原行为**。

### 1.2 已拍板决策（主理人采纳 PM 全部建议）

| 决策 | 结论 |
|------|------|
| Q1 审核后同步 | **局部 dispatch**（posts 单条 + 追加 auditLog/notifications），不 re-hydrate；re-hydrate 仅作兜底 |
| Q2 评分/收藏更新策略 | **成功后更新**（非乐观）；真库延迟低，避免回滚复杂度 |
| Q3 评分权威聚合 | ratings 真写 + 前端本地聚合展示；`recalc_post_rating(post_id)` RPC 放 P2 |
| Q4 审核通知范围 | 状态变化**只通知作者本人**（recipient_id=作者）；不广播；「新内容待审核」广播维持现状 |
| Q5 撤回/重提 | **纳入本轮**（REQ-V22-P0-07）；新建 SECURITY DEFINER RPC `withdraw_post/republish_post` |
| Q6 收藏 hydrate | **必须补** `fetchFavorites` + hydrate 并入（否则刷新收藏态丢） |

### 1.3 架构决策（含关键风险识别）

1. **审核三连 = admin client 直写（无需 RPC）**：已核对 `guard_post_write`（admin → return new）、posts RLS「管理员更新」、audit_logs「仅管理员写」+ `guard_audit_log_write`（admin 自动填 actor）、notifications「管理员新增」全部放行 admin。`moderatePost(postId, action, reason)` 顺序执行：① PATCH posts（.select().single() 返回更新后 post）→ ② INSERT audit_logs（action=通过/拒绝/下架，note=reason）→ ③ INSERT notifications（recipient_id=作者，type=review）。
   - **部分失败策略**：posts PATCH 失败 → `{ok:false}` 整体失败（前端不动）；posts 成功但 audit/notification 写入失败 → 返回 `{ok:true, post, warn:'审计或通知写入失败'}`（前端仍同步 post，避免假失败；console.warn 记录）——因 Supabase client 无事务，三表非原子，取「主表成功即成功」语义。

2. **撤回/重提必须走 SECURITY DEFINER RPC，且必须处理 guard 触发器冲突（关键）**：
   - 主理人/PRD 判断正确：普通用户 client 直写 posts.status 会被 `guard_post_write` raise（`new.status is distinct from old.status → raise`）。
   - **额外风险（架构师识别）**：即便用 SECURITY DEFINER 函数执行 `update posts set status=...`，**before update 触发器仍会执行**（触发器不随 definer 绕过），`guard_post_write` 会再次 raise；同理 `guard_audit_log_write` 会拒绝普通用户写 audit_logs。**因此 0007 迁移除建函数外，还必须为两个 guard 触发器增加「RPC 豁免分支」**：RPC 内 `perform set_config('app.rpc_status_transition','on',true)`（事务级），触发器开头检测该配置为 on 且调用者为作者本人时放行。这是本轮实现可行性的关键点，缺一不可。

3. **收藏 hydrate 硬缺口**：当前 AppContext hydrate 8 项、reducer HYDRATE 无 favorites → 补 `fetchFavorites(userId)` + hydrate 并入；**hydrate effect 依赖需加 `authUser?.id`**（登录态恢复后重拉一次，否则刷新后收藏仍丢）。

4. **评论用返回的真实 comment 覆盖本地拼装**：`addComment` 改为 `.insert(...).select().single()` 返回真实行（mapComment 派生 mine），reducer `ADD_COMMENT` 支持 `action.comment` 覆盖本地 author/mine/at。

5. **成功后更新（非乐观）**：ratePost / toggleFavorite 真库成功后才 dispatch；`AppContext` 的 addComment/ratePost/toggleFavorite 统一返回 `Promise<boolean>`，页面据此决定「是否清空输入框 / 是否提示」——DetailPage 评论失败**保留输入框内容**。

6. **markAllNotificationsRead 的 RLS 边界（架构师识别）**：notifications RLS「本人 update」`using (recipient_id = auth.uid())`——管理员收到的**广播通知**（recipient_id=null）无法被本人 update 标记已读（策略不匹配，guard 虽放行 admin 但 RLS 先行）。因此 `markAllNotificationsRead()` 用 `.update({unread:false}).eq('recipient_id', userId)` 只更新自己的通知；广播行的已读语义（如需）P2 加 RLS 策略或接受现状（管理员仍可点单条 READ_NOTIFICATION？单条同样受 RLS 限制，广播行也标不了）。设计中按「仅自己通知」实现，UI 文案「全部标记已读」语义不变（本地 dispatch 沿用现状全清）。

7. **PublishPage 现状无 SAVE_DRAFT 调用点（架构师核对）**：v2.1 重写 3 步式后「存为草稿」按钮已移除（grep 确认 PublishPage 仅 PUBLISH_BLOCKED 两处 dispatch）。REQ-V22-P0-05 的 `saveDraft` 改造仍做（repository 能力 + 返回真实 draft），接线点为 ProfilePage 删除草稿 + **发布页步骤 2 底部补回「存为草稿」辅助按钮（建议，轻量）**；若排期紧可仅保留 repository 能力，向主理人明示该偏差。

### 1.4 架构模式

沿用 **Provider + useReducer + selectors + repository** 分层；本轮核心是把「reducer 本地态动作」升级为「repository 真写 → 成功后 dispatch 同类型动作」的双轨模式（真库态走新路径，离线态走原路径），页面几乎不感知数据来源，仅按返回 Promise 控制 loading/输入保留。

---

## 2. 文件列表（精确相对路径）

### 2.1 新建文件

| 文件 | 归属需求 | 说明 |
|------|----------|------|
| `supabase/migrations/0007_rpc_withdraw_republish.sql` | REQ-V22-P0-07 | SECURITY DEFINER RPC `withdraw_post/republish_post` + `guard_post_write`/`guard_audit_log_write` 触发器豁免分支（幂等：`create or replace function` + `drop policy/trigger if exists` 重建） |

### 2.2 修改文件

| 文件 | 归属需求 | 改动点（行号级） |
|------|----------|------------------|
| `src/data/repository.js` | P0-01~07 | 写函数全家桶改造（见 3.3）：新增 `moderatePost`、`toggleFavorite` 真写、`markNotificationRead`/`markAllNotificationsRead`、`fetchFavorites`、`withdrawPost`/`republishPost`；增强 `addComment`（.select().single() 返回真实 comment）、`ratePost`（统一返回 {ok,error?}）、`saveDraft`（去离线 id + 返回真实 draft）、`deleteDraft`（统一返回） |
| `src/state/AppContext.jsx` | P0-01~06 | hydrate 增 `fetchFavorites` 并入（:42 Promise.all、:56 payload）；hydrate effect 依赖加 `authUser?.id`（:66）；`addComment/ratePost/toggleFavorite` 真库先调 repository 成功再 dispatch，返回 Promise<boolean>（:90-111） |
| `src/state/reducer.js` | P0-01~06 | HYDRATE case 加 `favorites`（:313-321）；`ADD_COMMENT` 支持 `action.comment` 真实对象覆盖（:89-116） |
| `src/pages/AdminPage.jsx` | P0-01/06 | 审核四动作（:117 confirmReject、:238 approve、:263 takedown、:280 恢复上架）真库先调 `moderatePost` 再 dispatch + `processingId` 禁用态；通知已读（:375 全部、:386 单条）真库先调 `markNotificationRead(s)` 再 dispatch |
| `src/pages/DetailPage.jsx` | P0-02/03/04 | 评论提交加 loading（:104-115 submitComment）；真库失败保留输入框内容；评分/收藏走 AppContext 改造后的返回 Promise 处理 toast |
| `src/pages/ProfilePage.jsx` | P0-05/07 | 删除草稿（:209）真库先调 `deleteDraft` 再 dispatch；撤回（:76）/重提（:86）真库先调 `withdrawPost`/`republishPost` 再 dispatch + 追加本地 auditLog |
| `src/pages/PublishPage.jsx` | P0-05 | 步骤 2 底部补回「存为草稿」按钮（真库调 `saveDraft`，离线走原 SAVE_DRAFT）；建议项（见 1.3-7） |
| `src/data/repository.test.js` | 全部 | 新增写函数契约测试（moderatePost/toggleFavorite/fetchFavorites/markNotificationRead 等，mock supabase） |
| `src/state/reducer.test.js` | P0-01~06 | 补充 HYDRATE favorites、ADD_COMMENT 真实 comment 分支断言 |
| `src/pages/pages.smoke.test.jsx` | 全部 | 发布/详情/个人页/管理台渲染回归（含 processing 禁用态不回归） |

### 2.3 不改动但需复核

| 文件 | 说明 |
|------|------|
| `src/lib/useAuth.jsx` | user.id 已可用（authUser.id）；无需改 |
| `src/components/TopNav.jsx` | 铃铛仅管理员可见、点击跳 /admin（v2 已按 role）；无需改 |
| `src/App.jsx` | 路由不变 |
| `package.json` | **无新增依赖** |

---

## 3. 数据结构与接口

### 3.1 类图（Mermaid classDiagram）

```mermaid
classDiagram
    class repository {
        <<static>>
        +moderatePost(postId, action, reason) Promise~{ok, post?, warn?, error?}~
        +addComment(postId, author, content, rating) Promise~{ok, comment?, error?}~
        +ratePost(postId, userId, value) Promise~{ok, error?}~
        +toggleFavorite(postId, userId) Promise~{ok, action?, error?}~
        +saveDraft(draft) Promise~{ok, draft?, error?}~
        +deleteDraft(id) Promise~{ok, error?}~
        +markNotificationRead(id) Promise~{ok, error?}~
        +markAllNotificationsRead() Promise~{ok, error?}~
        +fetchFavorites(userId) Promise~String[]~
        +withdrawPost(postId) Promise~{ok, error?}~
        +republishPost(postId) Promise~{ok, error?}~
    }
    class AppContext {
        +addComment(postId, postTitle, content, rating) Promise~boolean~
        +ratePost(postId, value) Promise~boolean~
        +toggleFavorite(postId) Promise~boolean~
        +hydrateEffect  // 增 fetchFavorites + 依赖 authUser.id
    }
    class AdminPage {
        -processingId: String|null
        +handleModerate(post, action, reason) Promise
        +handleMarkRead(id) Promise
    }
    class DetailPage {
        -submitting: Boolean
        +submitComment() Promise
    }
    class ProfilePage {
        +handleDeleteDraft(id) Promise
        +handleWithdraw(postId) Promise
        +handleRepublish(postId) Promise
    }
    class ModerateAction {
        <<enum>>
        +approve
        +reject
        +takedown
    }
    class FavoriteResult {
        <<enum>>
        +added
        +removed
    }
    class RPC {
        <<database function>>
        +withdraw_post(post_id uuid)
        +republish_post(post_id uuid)
    }

    repository --> ModerateAction
    repository --> FavoriteResult
    repository --> RPC : supabase.rpc()
    AppContext --> repository : 真库先调
    AdminPage --> repository : moderatePost / mark*
    DetailPage --> AppContext : addComment/ratePost/toggleFavorite
    ProfilePage --> repository : withdrawPost/republishPost/deleteDraft
    PublishPage --> repository : saveDraft
```

### 3.2 迁移 0007（幂等，可粘贴执行）——含 RPC + 触发器豁免

```sql
-- v2.2 REQ-V22-P0-07：撤回 / 重提 SECURITY DEFINER RPC + guard 触发器豁免分支
-- 幂等：create or replace function；触发器先 drop 再 create

-- ---------- 1. guard_post_write 增加 RPC 豁免分支（重组函数） ----------
create or replace function public.guard_post_write()
returns trigger
language plpgsql
security invoker
set search_path = pg_catalog, public
as $$
begin
  -- RPC 豁免：withdraw_post / republish_post 在事务内设置 app.rpc_status_transition=on，
  -- 由 RPC 自身完成 author_id 校验与 allowed transition，guard 放行状态流转。
  if current_setting('app.rpc_status_transition', true) = 'on' then
    return new;
  end if;

  if tg_op = 'INSERT' then
    -- ……（保持 0003 原有 INSERT 校验不变）……
    return new;
  end if;

  if public.is_admin() then
    return new;
  end if;

  -- ……（保持 0003 原有普通用户校验不变）……
  return new;
end;
$$;

drop trigger if exists guard_post_write on public.posts;
create trigger guard_post_write
  before insert or update on public.posts
  for each row execute function public.guard_post_write();

-- ---------- 2. guard_audit_log_write 增加 RPC 豁免分支（重组函数） ----------
create or replace function public.guard_audit_log_write()
returns trigger
language plpgsql
security invoker
set search_path = pg_catalog, public
as $$
begin
  -- RPC 豁免：withdraw/republish 由 definer 写入审计，guard 放行（actor 由 RPC 显式设置）
  if current_setting('app.rpc_status_transition', true) = 'on' then
    return new;
  end if;
  if not public.is_admin() then
    raise exception '仅管理员可写审计日志';
  end if;
  -- ……（保持 0003 原有自动填 actor 逻辑不变）……
  return new;
end;
$$;

drop trigger if exists guard_audit_log_write on public.audit_logs;
create trigger guard_audit_log_write
  before insert or update on public.audit_logs
  for each row execute function public.guard_audit_log_write();

-- ---------- 3. 撤回 RPC ----------
create or replace function public.withdraw_post(p_post_id uuid)
returns void
language plpgsql
security definer
set search_path = pg_catalog, public
as $$
declare
  v_old_status public.post_status;
  v_title text;
begin
  -- 事务级豁免标记（guard 触发器据此放行）
  perform set_config('app.rpc_status_transition', 'on', true);

  select status, title into v_old_status, v_title
  from public.posts where id = p_post_id and author_id = auth.uid();

  if v_old_status is null then
    raise exception '帖子不存在或不是你的内容';
  end if;
  if v_old_status not in ('pending-review'::public.post_status, 'normal'::public.post_status) then
    raise exception '当前状态不允许撤回（仅待审核/正常可撤回）';
  end if;

  update public.posts
     set status = 'removed'::public.post_status,
         review_result = null
   where id = p_post_id;

  insert into public.audit_logs (actor_id, actor_name, action, target_post_id, target_title, note)
  values (auth.uid(), coalesce((select display_name from public.profiles where id = auth.uid()), ''),
          '撤回', p_post_id, v_title, '作者主动撤回');
end;
$$;

-- ---------- 4. 重提 RPC ----------
create or replace function public.republish_post(p_post_id uuid)
returns void
language plpgsql
security definer
set search_path = pg_catalog, public
as $$
declare
  v_old_status public.post_status;
  v_title text;
begin
  perform set_config('app.rpc_status_transition', 'on', true);

  select status, title into v_old_status, v_title
  from public.posts where id = p_post_id and author_id = auth.uid();

  if v_old_status is null then
    raise exception '帖子不存在或不是你的内容';
  end if;
  if v_old_status not in ('rejected'::public.post_status, 'taken-down'::public.post_status) then
    raise exception '当前状态不允许重提（仅已拒绝/已下架可重提）';
  end if;

  update public.posts
     set status = 'pending-review'::public.post_status,
         review_result = null,
         reject_reason = null
   where id = p_post_id;

  insert into public.audit_logs (actor_id, actor_name, action, target_post_id, target_title, note)
  values (auth.uid(), coalesce((select display_name from public.profiles where id = auth.uid()), ''),
          '重提', p_post_id, v_title, '作者整改后重新提交');
end;
$$;

-- ---------- 5. 授权：仅 authenticated 可调用，禁止 anon ----------
revoke all on function public.withdraw_post(uuid) from public;
revoke all on function public.republish_post(uuid) from public;
grant execute on function public.withdraw_post(uuid) to authenticated;
grant execute on function public.republish_post(uuid) to authenticated;
```

> 说明：函数以 SECURITY DEFINER（owner）执行，可绕过 RLS 读 posts/写 audit_logs；`set_config(..., true)` 第三个参数 true 表示事务级（local），事务结束自动清除，不会污染后续请求。**触发器豁免分支是必须的**——否则 RPC 内 update 仍被 `guard_post_write` 拦截（触发器不随 definer 绕过）。

### 3.3 repository 写函数返回契约（统一 `{ok, error?}`，失败不吞错）

```js
// 审核三连（admin client 直写，无需 RPC）
export async function moderatePost(postId, action, reason = '') {
  if (!isSupabaseConfigured || !supabase) return { ok: false, error: '后端未接入' };
  try {
    // ① 先查帖子（取作者与标题，供通知/审计）
    const { data: row, error: fetchErr } = await supabase
      .from('posts').select('id, author_id, title, status').eq('id', postId).single();
    if (fetchErr) throw fetchErr;
    // ② PATCH posts（guard_post_write 对 admin 放行；RLS 管理员更新放行）
    const map = { approve: 'normal', reject: 'rejected', takedown: 'taken-down' };
    const { data: updated, error: updErr } = await supabase
      .from('posts')
      .update({
        status: map[action],
        review_result: action === 'approve' ? 'approved' : action,
        ...(action === 'reject' || action === 'takedown' ? { reject_reason: reason } : {}),
      })
      .eq('id', postId)
      .select()
      .single();
    if (updErr) throw updErr;
    // ③ INSERT audit_logs（guard_audit_log_write 自动填 actor）
    const label = action === 'approve' ? '通过' : action === 'reject' ? '拒绝' : '下架';
    const { error: auditErr } = await supabase.from('audit_logs').insert({
      actor_id: null, // guard 自动填 auth.uid() + actor_name
      action: label, target_post_id: postId, target_title: row.title, note: reason || '管理员在审核队列中处理',
    });
    // ④ INSERT notifications（通知作者本人，Q4）
    const { error: notifErr } = await supabase.from('notifications').insert({
      recipient_id: row.author_id, type: 'review', title: `审核结果：${label}`,
      description: `你的内容「${row.title}」已${label}${reason ? '，原因：' + reason : ''}`, unread: true,
    });
    return { ok: true, post: mapPost(updated), warn: auditErr || notifErr ? '审计或通知写入失败' : undefined };
  } catch (e) {
    console.error('[repository] moderatePost 失败：', e?.message || e);
    return { ok: false, error: e?.message || String(e) };
  }
}

// 评论：.insert(...).select().single() 返回真实 comment（含 mine 派生）
export async function addComment(postId, author, content, rating = 0) {
  // …… getUser → insert({...}) .select() .single() → mapComment(data, userId)
  return { ok: true, comment: mapComment(data, userId) };
}

// 评分：统一返回，失败不吞错
export async function ratePost(postId, userId, value) {
  if (!isSupabaseConfigured || !supabase) return { ok: false, error: '后端未接入' };
  try {
    const { error } = await supabase.from('ratings')
      .upsert({ post_id: postId, user_id: userId, value }, { onConflict: 'post_id,user_id' });
    if (error) throw error;
    return { ok: true };
  } catch (e) { console.error(...); return { ok: false, error: e?.message || String(e) }; }
}

// 收藏：查 → insert/delete → { ok, action:'added'|'removed' }
export async function toggleFavorite(postId, userId) {
  const { data, error } = await supabase.from('favorites')
    .select('id').eq('post_id', postId).eq('user_id', userId).maybeSingle();
  if (error) throw error;
  if (data) { await supabase.from('favorites').delete().eq('id', data.id); return { ok: true, action: 'removed' }; }
  await supabase.from('favorites').insert({ post_id: postId, user_id: userId });
  return { ok: true, action: 'added' };
}

// 草稿：去离线 id（DB 生成 UUID）、.select().single() 返回真实 draft
export async function saveDraft(draft) {
  const { data, error } = await supabase.from('drafts').insert({
    title: draft.title, category: draft.category, type: draft.type,
    summary: draft.summary ?? '', body: draft.body ?? '', usage: draft.usage ?? '',
    link: draft.link ?? '', zip: draft.zip ?? '', tags: draft.tags ?? [],
    words: draft.words ?? 0, updated_at: new Date().toISOString(),
  }).select().single();
  return { ok: true, draft: mapDraft(data) };
}

// 通知已读
export async function markNotificationRead(id) {
  const { error } = await supabase.from('notifications').update({ unread: false }).eq('id', id);
  return error ? { ok: false, error: error.message } : { ok: true };
}
export async function markAllNotificationsRead() {
  // RLS 边界：只更新 recipient_id = 当前用户 的行（广播行不更新，见 1.3-6）
  const { data: authData } = await supabase.auth.getUser();
  const userId = authData?.user?.id;
  const { error } = await supabase.from('notifications')
    .update({ unread: false }).eq('recipient_id', userId);
  return error ? { ok: false, error: error.message } : { ok: true };
}

// 收藏读（hydrate 并入，Q6）
export async function fetchFavorites(userId) {
  if (!isSupabaseConfigured || !supabase || !userId) return [];
  const { data, error } = await supabase.from('favorites').select('post_id').eq('user_id', userId);
  if (error) { console.warn('[repository] fetchFavorites 失败：', error?.message || error); return []; }
  return (data || []).map((r) => r.post_id);
}

// 撤回/重提：封装 RPC
export async function withdrawPost(postId) {
  const { error } = await supabase.rpc('withdraw_post', { p_post_id: postId });
  return error ? { ok: false, error: error.message } : { ok: true };
}
export async function republishPost(postId) {
  const { error } = await supabase.rpc('republish_post', { p_post_id: postId });
  return error ? { ok: false, error: error.message } : { ok: true };
}
```

### 3.4 AppContext 双轨接线（真库先调 → 成功后 dispatch）

```js
// hydrate：Promise.all 增加 fetchFavorites(authUser?.id)；effect 依赖加 authUser?.id
// 说明：登录态恢复后（getSession）authUser 从 null → 用户，触发二次 hydrate 拉取 favorites，
// 保证刷新后收藏态不丢（Q6）。

// toggleFavorite：返回 Promise<boolean>，页面可 await
const toggleFavorite = useCallback(async (postId) => {
  if (!requireLogin('收藏')) return false;
  if (!isSupabaseConfigured) { dispatch({ type: 'TOGGLE_FAVORITE', postId }); return true; }
  const res = await repository.toggleFavorite(postId, authUser.id);
  if (!res.ok) { showToast('操作失败，未写入服务器：' + (res.error || '未知错误'), 'error'); return false; }
  dispatch({ type: 'TOGGLE_FAVORITE', postId }); // reducer 按 has 反转，与 action 一致
  return true;
}, [authUser, isSupabaseConfigured, ...]);

// ratePost / addComment 同构：真库成功 → dispatch（addComment 传 res.comment）
// addComment 失败 → 返回 false，DetailPage 据此不清空输入框
```

---

## 4. 程序调用流程

### 4.1 时序图（Mermaid sequenceDiagram）

```mermaid
sequenceDiagram
    autonumber
    actor A as 管理员
    participant Adm as AdminPage
    participant Repo as repository
    participant DB as Supabase(posts/audit/notif)
    participant Ctx as AppContext
    actor U as 普通用户
    participant Det as DetailPage
    participant RPC as Supabase RPC(withdraw/republish)
    participant Pro as ProfilePage

    Note over A, Ctx: 流程一：审核三连（admin client 直写）
    A->>Adm: 点击「通过/拒绝/下架/恢复上架」
    Adm->>Adm: setProcessingId(post.id)（按钮禁用）
    Adm->>Repo: moderatePost(postId, action, reason)
    Repo->>DB: PATCH posts（status/review_result/reject_reason）→ .select().single()
    Repo->>DB: INSERT audit_logs（guard 自动填 actor）
    Repo->>DB: INSERT notifications（recipient_id=作者）
    DB-->>Repo: 更新后 post
    Repo-->>Adm: {ok:true, post, warn?}
    Adm->>Ctx: dispatch MODERATE（局部）+ 追加本地 auditLog/notifications
    Adm-->>A: toast 成功；processingId 复位；失败则 toast「未写入服务器」且本地不动

    Note over U, Ctx: 流程二：收藏 toggle（成功后更新）
    U->>Det: 点击收藏
    Det->>Ctx: toggleFavorite(postId) → Promise
    Ctx->>Repo: toggleFavorite(postId, userId)：查 → insert/delete
    Repo-->>Ctx: {ok, action:'added'|'removed'}
    Ctx->>Ctx: dispatch TOGGLE_FAVORITE（本地反转）
    Ctx-->>Det: true（成功）；false（失败 toast，本地不动）

    Note over U, Ctx: 流程三：评论提交（返回真实 comment）
    U->>Det: 填写评论 → 提交（按钮 loading）
    Det->>Ctx: addComment(postId, postTitle, content, rating) → Promise
    Ctx->>Repo: addComment(...)：insert.select().single()
    Repo-->>Ctx: {ok, comment}（作者快照+mine）
    Ctx->>Ctx: dispatch ADD_COMMENT(postId, ..., comment)
    Ctx-->>Det: true → 清空输入框；false → toast + 保留输入框内容

    Note over U, Pro: 流程四：撤回 / 重提（SECURITY DEFINER RPC）
    U->>Pro: 点击「撤回」
    Pro->>Repo: withdrawPost(postId) → supabase.rpc('withdraw_post')
    RPC->>RPC: set_config(app.rpc_status_transition,on)（事务级豁免 guard）
    RPC->>RPC: 校验 author_id=auth.uid() + status∈(pending-review,normal)
    RPC->>DB: update posts status='removed'
    RPC->>DB: insert audit_logs（guard 豁免放行）
    RPC-->>Repo: void / raise
    Repo-->>Pro: {ok} / {ok:false, error}
    Pro->>Ctx: dispatch WITHDRAW_POST + 追加本地 auditLog（成功路径）
```

### 4.2 关键流程说明

- **审核**：`moderatePost` 三连顺序执行；posts 成功即 `ok:true`（warn 提示审计/通知失败），前端仍同步，避免假失败；失败 `ok:false` 本地不动。
- **评论/评分/收藏**：均「成功后更新」；AppContext 返回 `Promise<boolean>`，DetailPage 评论提交仅在 `true` 时清空输入框。
- **撤回/重提**：RPC 事务级豁免 guard 触发器；函数内完成 author + allowed transition 校验；`audit_logs` 由 definer 写入（guard 豁免）。
- **hydrate**：登录后二次 hydrate 拉 favorites；`HYDRATE` payload 与 reducer 均加 `favorites`。

---

## 5. 任务列表（有序、含依赖、按实现顺序）

> 分组原则：T01 基础设施（RPC 迁移 + repository 写函数契约）→ T02 状态层（AppContext/reducer）→ T03 管理端接线 → T04 用户端接线 → T05 测试收尾。T03/T04 依赖 T02（页面消费状态层新 API）是合理层次依赖，非过度线性链。

| 任务 ID | 任务名 | 归属文件（源文件） | 依赖 | 优先级 | 验收要点 |
|---------|--------|--------------------|------|--------|----------|
| **T01** | 项目基础设施：0007 RPC 迁移 + repository 写函数契约全家桶 | `supabase/migrations/0007_rpc_withdraw_republish.sql`（新）、`src/data/repository.js`（moderatePost/addComment 增强/ratePost 返回/toggleFavorite 真写/saveDraft 去 id/deleteDraft 返回/markNotificationRead(s)/fetchFavorites/withdrawPost/republishPost）、`src/data/repository.test.js`（新写函数契约测试） | — | P0 | 0007 幂等可重复执行；withdraw/republish 经 RPC 成功流转且 guard 豁免生效（普通用户直写仍被挡）；所有写函数统一 `{ok,error?}`、失败不吞错；fetchFavorites 返回 post_id 数组 |
| **T02** | 状态层：AppContext 双轨接线 + reducer 扩展 | `src/state/AppContext.jsx`（hydrate 增 favorites + effect 依赖 authUser.id + addComment/ratePost/toggleFavorite 真库先调后 dispatch 返回 Promise<boolean>）、`src/state/reducer.js`（HYDRATE 加 favorites；ADD_COMMENT 支持真实 comment 覆盖）、`src/state/reducer.test.js`（HYDRATE favorites + 真实 comment 分支） | T01 | P0 | 真库态下评论/评分/收藏先真写成功再 dispatch；失败 toast 本地不动；hydrate 含 favorites，登录后刷新收藏态保持；离线态行为不变 |
| **T03** | 管理端接线：审核三连 + 通知已读 | `src/pages/AdminPage.jsx`（MODERATE → moderatePost + processingId 禁用态；READ_NOTIFICATION/READ_ALL → mark* 真写）、`src/pages/pages.smoke.test.jsx`（管理台渲染回归）、`src/state/reducer.test.js`（MODERATE 相关补充） | T02 | P0 | 审核四动作真库三表变化、按钮处理中禁用防重复；通知已读真写；失败 toast「未写入服务器」；离线态维持原行为 |
| **T04** | 用户端接线：评论/评分/收藏/草稿/撤回重提 | `src/pages/DetailPage.jsx`（评论 loading + 失败保留输入框；评分/收藏失败 toast）、`src/pages/ProfilePage.jsx`（DELETE_DRAFT → deleteDraft；WITHDRAW/REPUBLISH → RPC + 本地 auditLog 追加）、`src/pages/PublishPage.jsx`（补回「存为草稿」→ saveDraft；建议项） | T01、T02 | P0 | 评论真写后 comments/reviews 可见、失败保留输入；评分/收藏真写刷新不丢；草稿增删真库同步；撤回后前台不可见、重提回 pending-review、审计留痕 |
| **T05** | 测试与联调回归 | `src/data/repository.test.js`（写函数契约完整覆盖）、`src/state/reducer.test.js`（全量回归）、`src/pages/pages.smoke.test.jsx`（发布/详情/个人/管理台冒烟） | T03、T04 | P1 | 单测全绿（含 RPC 调用封装、favorites hydrate、真实 comment）；六类互动真库闭环手动冒烟通过；30 个老测试债不新增 |

### 任务依赖图

```mermaid
graph LR
    T01[T01 基础设施<br/>RPC迁移+repository契约] --> T02[T02 状态层<br/>AppContext+reducer]
    T02 --> T03[T03 管理端接线<br/>AdminPage]
    T02 --> T04[T04 用户端接线<br/>Detail/Profile/Publish]
    T03 --> T05[T05 测试与联调]
    T04 --> T05[T05 测试与联调]
```

> 说明：T01 是唯一地基（RPC 迁移必须先执行，否则 withdraw/republish 无函数可调、guard 不豁免）；T03/T04 均仅依赖 T01+T02，可并行；T05 汇合联调。

---

## 6. 依赖包列表

**本轮无新增第三方依赖。** 沿用现有依赖：

```
- react@^18.3.1 / react-dom@^18.3.1: UI 框架
- react-router-dom@^6.30.4: 路由
- @mui/material@^5.15.20 + @emotion/react@^11.11.4 + @emotion/styled@^11.11.5: 组件库
- @supabase/supabase-js@^2.45.0: Supabase 客户端（auth/db/rpc/storage）
- tailwindcss@^3.4.4 + postcss@^8.4.38 + autoprefixer@^10.4.19: 原子样式
- vite@^5.3.1 + @vitejs/plugin-react@^4.3.1: 构建
- vitest@^4.1.10: 测试
```

---

## 7. 共享知识（跨文件约定）

- **写函数统一契约**：所有 repository 写函数返回 `{ ok, error? }`（成功可附 `post/comment/draft/action/warn`），**失败不吞错**（`console.error` + 显式 error），与 `createPost` 风格一致。
- **真写时序约定**：真库模式一律「先 repository 成功 → 再 dispatch 本地同类型动作」；失败 toast「操作失败，未写入服务器：{原因}」+ 本地不动；离线演示态（`isSupabaseConfigured=false`）走原 reducer 路径，行为不变。
- **页面消费约定**：`AppContext` 的 addComment/ratePost/toggleFavorite 返回 `Promise<boolean>`；页面只在 `true` 时清空输入/复位，`false` 时保留现场便于重试。
- **审核三连**：admin client 直写（无需 RPC）；posts 成功即成功（audit/notif 失败附 warn，不整体失败）；audit actor 由 `guard_audit_log_write` 自动填，**客户端不传 actor**；通知只发作者本人（Q4）。
- **撤回/重提**：必须走 `supabase.rpc('withdraw_post'/'republish_post')`；repository 封装 `withdrawPost/republishPost`；**普通用户 client 直写 posts.status 一律被 guard 拦截**（这是既有安全设计，勿绕过）。
- **guard 豁免机制**：RPC 内 `perform set_config('app.rpc_status_transition','on',true)`（事务级，true=local，事务结束自动清除）；触发器读取 `current_setting('app.rpc_status_transition', true)` 放行；**不在事务外设置该变量**，避免污染普通请求。
- **收藏一致性**：`fetchFavorites` 必须并入 hydrate 且 hydrate effect 依赖 `authUser?.id`；reducer `HYDRATE` 必须含 `favorites` 字段；否则刷新收藏态丢失（Q6 硬缺口）。
- **通知已读 RLS 边界**：`markAllNotificationsRead` 只更新 `recipient_id = 当前用户` 的行；管理员收到的广播通知（recipient_id=null）本轮不标记已读（RLS「本人 update」限制），如需 P2 加策略。
- **评论 mine 派生**：`addComment` 返回的 comment 用 `mapComment(row, userId)` 派生 `mine`，不持久化 mine 列。
- **状态流转白名单**：withdraw：pending-review/normal → removed；republish：rejected/taken-down → pending-review；其余流转由 RPC 校验拒绝。
- **测试**：写函数契约用 vitest + mock supabase；reducer 纯函数测试保持无副作用。

---

## 8. 待明确事项

Q1–Q6 已由主理人按 PM 建议拍板，设计直接采用（见 1.2）。架构师补充识别以下实现注意点，无需用户拍板但需主理人知悉：

| 项 | 说明 | 处理 |
|----|------|------|
| **guard 触发器冲突** | SECURITY DEFINER 不绕过触发器：`guard_post_write`/`guard_audit_log_write` 会拦截 RPC 内的 status 流转与审计写入 | 0007 迁移必须重组两个触发器增加 `app.rpc_status_transition` 豁免分支（已写入 3.2 SQL 草案）；**这是本轮实现可行性的关键** |
| **PublishPage 无 SAVE_DRAFT 调用点** | v2.1 重写后「存为草稿」按钮已移除（grep 确认） | `saveDraft` repository 能力仍改造；建议 T04 在步骤 2 补回「存为草稿」辅助按钮；若排期紧可仅保留 repository 能力并向用户明示 |
| **markAll 广播已读边界** | RLS「本人 update」使管理员广播通知（recipient_id=null）无法标记已读 | 本轮只更新自己的通知；广播已读语义 P2（加 RLS 策略或接受现状） |
| **评分权威聚合** | 详情页均分为「ratings 真写 + 前端本地聚合」，`posts.rating_avg/rating_count` 权威值刷新后仍为旧值 | `recalc_post_rating(post_id)` SECURITY DEFINER RPC 放 P2（PRD Q3） |
| **0007 迁移执行** | 与 0005/0006 同流程，需主理人通过 Management API 执行（SQL 已幂等：`create or replace function` + 触发器 drop/create） | 主理人执行 |
| **孤儿文件清理** | 沿用 v2.1 决策：本期不做，P2 定时任务 | 不属本轮范围 |
| **30 个老测试债** | PRD 提及的存量测试债不在本轮清理范围 | T05 只保证不新增回归 |

---

> 本文档为 v2.2 增量架构设计与任务分解一体输出；工程师按 T01→T02→T03/T04→T05 顺序实现（T03/T04 可并行）。所有决策已按主理人拍板默认值落实；两个关键风险（guard 触发器豁免、PublishPage 草稿入口缺失）已在设计中显式标注处理方式。
