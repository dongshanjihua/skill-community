-- ============================================================
-- v2.2 REQ-V22-P0-07：撤回 / 重提 SECURITY DEFINER RPC + guard 触发器豁免分支
-- 前置：0001_init.sql、0002_contract_alignment.sql、0003_rls_hardening.sql
-- 说明：
--   1) 普通用户 client 直写 posts.status 会被 guard_post_write 拦截（安全设计，勿绕过）；
--      作者撤回/重提必须走本迁移的 SECURITY DEFINER RPC。
--   2) SECURITY DEFINER 不绕过 before update 触发器：RPC 内 update posts / insert audit_logs
--      仍会被 guard_post_write / guard_audit_log_write 执行并 raise。因此本迁移同时
--      **重组两个 guard 触发器**，增加事务级豁免分支：
--      RPC 内 perform set_config('app.rpc_status_transition','on',true)（true=local，
--      事务结束自动清除），触发器开头检测该配置为 on 时放行。
--   3) 幂等：create or replace function + drop/create trigger。
--   4) 只创建，由主理人通过 Management API 在用户库执行。
-- ============================================================

-- ---------- 1. guard_post_write：重组，增加 RPC 豁免分支（其余逻辑保持 0003 不变） ----------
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
    if new.author_id is distinct from auth.uid() then
      raise exception '帖子作者必须是当前用户';
    end if;
    if new.status <> 'pending-review'::public.post_status then
      raise exception '新帖子必须进入待审核状态';
    end if;
    -- 身份快照来自 profiles，客户端传值不可信。
    select p.display_name, p.dept
      into new.author_name, new.author_dept
    from public.profiles as p
    where p.id = auth.uid();
    new.post_type := new.type;
    new.reads := 0;
    new.favs_count := 0;
    new.favs := 0;
    new.rating_avg := 0;
    new.rating := 0;
    new.rating_count := 0;
    new.hot := false;
    new.review_result := null;
    new.reject_reason := null;
    new.moderated_by := null;
    new.moderated_at := null;
    return new;
  end if;

  if public.is_admin() then
    return new;
  end if;

  if old.author_id is distinct from auth.uid()
     or new.author_id is distinct from old.author_id
     or new.author_name is distinct from old.author_name
     or new.author_dept is distinct from old.author_dept
     or new.status is distinct from old.status
     or new.review_result is distinct from old.review_result
     or new.reject_reason is distinct from old.reject_reason
     or new.moderated_by is distinct from old.moderated_by
     or new.moderated_at is distinct from old.moderated_at
     or new.reads is distinct from old.reads
     or new.favs_count is distinct from old.favs_count
     or new.favs is distinct from old.favs
     or new.rating_avg is distinct from old.rating_avg
     or new.rating is distinct from old.rating
     or new.rating_count is distinct from old.rating_count
     or new.hot is distinct from old.hot then
    raise exception '普通用户不能修改审核、身份或统计字段';
  end if;

  -- 作者只可编辑仍处于待审核/拒绝/撤回状态的内容；状态流转必须走 RPC。
  if old.status not in (
    'pending-review'::public.post_status,
    'rejected'::public.post_status,
    'removed'::public.post_status
  ) then
    raise exception '当前状态不允许作者直接编辑';
  end if;
  new.post_type := new.type;
  return new;
end;
$$;

drop trigger if exists guard_post_write on public.posts;
create trigger guard_post_write
  before insert or update on public.posts
  for each row execute function public.guard_post_write();

-- ---------- 2. guard_audit_log_write：重组，增加 RPC 豁免分支（其余逻辑保持 0003 不变） ----------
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
  new.actor_id := auth.uid();
  select p.display_name into new.actor_name
  from public.profiles as p where p.id = auth.uid();
  new.actor := new.actor_name;
  new.created_at := now();
  new.at := new.created_at;
  if new.target_post_id is not null then
    select p.title into new.target_title
    from public.posts as p where p.id = new.target_post_id;
    new.target := new.target_title;
  end if;
  return new;
end;
$$;

drop trigger if exists guard_audit_log_write on public.audit_logs;
create trigger guard_audit_log_write
  before insert or update on public.audit_logs
  for each row execute function public.guard_audit_log_write();

-- ---------- 3. 撤回 RPC：pending-review / normal → removed ----------
create or replace function public.withdraw_post(p_post_id uuid)
returns void
language plpgsql
security definer
set search_path = pg_catalog, public
as $$
declare
  v_old_status public.post_status;
  v_title text;
  v_actor_name text;
begin
  -- 事务级豁免标记（guard 触发器据此放行；事务结束自动清除）
  perform set_config('app.rpc_status_transition', 'on', true);

  select status, title into v_old_status, v_title
  from public.posts
  where id = p_post_id and author_id = auth.uid();

  if v_old_status is null then
    raise exception '帖子不存在或不是你的内容';
  end if;
  if v_old_status not in ('pending-review'::public.post_status, 'normal'::public.post_status) then
    raise exception '当前状态不允许撤回（仅待审核/正常可撤回）';
  end if;

  select display_name into v_actor_name
  from public.profiles where id = auth.uid();

  update public.posts
     set status = 'removed'::public.post_status,
         review_result = null
   where id = p_post_id;

  insert into public.audit_logs (
    actor_id, actor_name, actor, action,
    target_post_id, target_title, target, note, created_at, at
  ) values (
    auth.uid(), coalesce(v_actor_name, ''), coalesce(v_actor_name, ''), '撤回',
    p_post_id, v_title, v_title, '作者主动撤回', now(), now()
  );
end;
$$;

-- ---------- 4. 重提 RPC：rejected / taken-down → pending-review ----------
create or replace function public.republish_post(p_post_id uuid)
returns void
language plpgsql
security definer
set search_path = pg_catalog, public
as $$
declare
  v_old_status public.post_status;
  v_title text;
  v_actor_name text;
begin
  perform set_config('app.rpc_status_transition', 'on', true);

  select status, title into v_old_status, v_title
  from public.posts
  where id = p_post_id and author_id = auth.uid();

  if v_old_status is null then
    raise exception '帖子不存在或不是你的内容';
  end if;
  if v_old_status not in ('rejected'::public.post_status, 'taken-down'::public.post_status) then
    raise exception '当前状态不允许重提（仅已拒绝/已下架可重提）';
  end if;

  select display_name into v_actor_name
  from public.profiles where id = auth.uid();

  update public.posts
     set status = 'pending-review'::public.post_status,
         review_result = null,
         reject_reason = null
   where id = p_post_id;

  insert into public.audit_logs (
    actor_id, actor_name, actor, action,
    target_post_id, target_title, target, note, created_at, at
  ) values (
    auth.uid(), coalesce(v_actor_name, ''), coalesce(v_actor_name, ''), '重提',
    p_post_id, v_title, v_title, '作者整改后重新提交', now(), now()
  );
end;
$$;

-- ---------- 5. 授权：仅 authenticated 可调用，禁止 anon / public ----------
revoke all on function public.withdraw_post(uuid) from public;
revoke all on function public.republish_post(uuid) from public;
grant execute on function public.withdraw_post(uuid) to authenticated;
grant execute on function public.republish_post(uuid) to authenticated;
