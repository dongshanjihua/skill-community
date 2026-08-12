-- ============================================================
-- v2.4 REQ-V24-04/05：阅读防刷 + 广播通知已读
-- 前置：0001-0008 已执行（record_view 为 0008 版，无去重）
-- 说明：
--   1) view_dedup 表启用 RLS 但不建客户端策略（默认 deny），仅 record_view（definer）读写；
--   2) record_view 改造：authenticated 走 view_dedup 5 分钟窗口去重；anon 照常 +1；
--   3) 广播通知（recipient_id=null）补 RLS「管理员更新广播」（PG 无 create policy if not exists，
--      用 drop policy + create policy 实现幂等）。
--   4) 幂等：create table if not exists / create or replace function / drop+create policy。
--      只创建，由主理人通过 Management API 执行。
-- ============================================================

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
    -- authenticated：服务端严格去重（Q5 兜底，即使清 localStorage 也生效）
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
