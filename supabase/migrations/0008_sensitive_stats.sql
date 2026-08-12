-- ============================================================
-- v2.3 REQ-V23-01~04：敏感词服务端强制校验 + 阅读量计数 + 评分权威聚合
-- 前置：0001-0007 已执行（guard_post_write 为 0007 重组版）
-- 说明：
--   1) 坑①：guard_post_write 是 security invoker，直接 select sensitive_words 会因
--      RLS「仅管理员读取」对普通用户返回空 → 必须经 security definer 函数 sensitive_hits 读词库。
--   2) 坑②：record_view RPC 内 update posts 仍会触发 guard（触发器不因 definer 跳过），
--      普通用户上下文会被 new.reads 变化拦 → RPC 内 set_config('app.rpc_system_write','on',true)
--      事务级豁免（与 0007 的 app.rpc_status_transition 语义分离）。
--   3) 坑③：评分聚合触发器 update posts 的 rating_avg/rating 镜像列同样被 guard 拦 →
--      聚合函数必须 security definer + 事务内 system_write 豁免。
--   4) 幂等：create or replace function + drop/create trigger；只创建，由主理人 Management API 执行。
-- ============================================================

-- ---------- 1. sensitive_hits：security definer 读词库（坑① 关键） ----------
create or replace function public.sensitive_hits(p_text text)
returns text[]
language plpgsql
security definer
set search_path = pg_catalog, public
as $$
declare
  v_hits text[] := '{}';
  v_word text;
begin
  for v_word in select word from public.sensitive_words loop
    if position(v_word in coalesce(p_text, '')) > 0 then
      v_hits := array_append(v_hits, v_word);
    end if;
  end loop;
  return v_hits;
end;
$$;

revoke all on function public.sensitive_hits(text) from public;
grant execute on function public.sensitive_hits(text) to authenticated;
-- anon 无 posts INSERT/UPDATE 策略，不需 grant（保持最小授权）

-- ---------- 2. guard_post_write：重组（0007 版 + 敏感词检测 + system_write 豁免） ----------
create or replace function public.guard_post_write()
returns trigger
language plpgsql
security invoker
set search_path = pg_catalog, public
as $$
declare
  v_hits text[];
begin
  -- 豁免分支最前：withdraw/republish（status_transition）与系统写（system_write：record_view/评分聚合）
  if current_setting('app.rpc_status_transition', true) = 'on'
     or current_setting('app.rpc_system_write', true) = 'on' then
    return new;
  end if;

  if tg_op = 'INSERT' then
    -- 敏感词检测（admin 发布信任跳过；普通用户必须过服务端强制校验）
    if not public.is_admin() then
      v_hits := public.sensitive_hits(
        coalesce(new.title, '') || coalesce(new.summary, '') || coalesce(new.body, '')
        || coalesce(array_to_string(new.tags, ' '), '')
      );
      if cardinality(v_hits) > 0 then
        raise exception '内容命中敏感词：%', array_to_string(v_hits, '、');
      end if;
    end if;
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

  -- 作者更新分支：先敏感词检测，再原有字段保护检查
  v_hits := public.sensitive_hits(
    coalesce(new.title, '') || coalesce(new.summary, '') || coalesce(new.body, '')
    || coalesce(array_to_string(new.tags, ' '), '')
  );
  if cardinality(v_hits) > 0 then
    raise exception '内容命中敏感词：%', array_to_string(v_hits, '、');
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

-- ---------- 3. republish_post：update 前显式校验（其事务内已设 status_transition=on，guard 会跳过） ----------
create or replace function public.republish_post(p_post_id uuid)
returns void
language plpgsql
security definer
set search_path = pg_catalog, public
as $$
declare
  v_old_status public.post_status;
  v_title text; v_actor_name text;
  v_summary text; v_body text; v_tags text[];
  v_hits text[];
begin
  perform set_config('app.rpc_status_transition', 'on', true);

  select status, title, summary, body, tags
    into v_old_status, v_title, v_summary, v_body, v_tags
  from public.posts
  where id = p_post_id and author_id = auth.uid();

  if v_old_status is null then
    raise exception '帖子不存在或不是你的内容';
  end if;
  if v_old_status not in ('rejected'::public.post_status, 'taken-down'::public.post_status) then
    raise exception '当前状态不允许重提（仅已拒绝/已下架可重提）';
  end if;

  -- 敏感词显式校验（guard 因豁免跳过，这里补上最后防线）
  v_hits := public.sensitive_hits(
    coalesce(v_title, '') || coalesce(v_summary, '') || coalesce(v_body, '')
    || coalesce(array_to_string(v_tags, ' '), '')
  );
  if cardinality(v_hits) > 0 then
    raise exception '内容命中敏感词：%', array_to_string(v_hits, '、');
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

-- ---------- 4. record_view：阅读量 +1（坑②：definer + system_write 豁免） ----------
create or replace function public.record_view(p_post_id uuid)
returns void
language plpgsql
security definer
set search_path = pg_catalog, public
as $$
begin
  perform set_config('app.rpc_system_write', 'on', true);  -- 事务级豁免，防 guard 拦 reads 变化
  update public.posts set reads = reads + 1 where id = p_post_id;
end;
$$;

revoke all on function public.record_view(uuid) from public;
grant execute on function public.record_view(uuid) to anon, authenticated;  -- 无需登录（Q2）

-- ---------- 5. 评分权威聚合：ratings AFTER 触发器（坑③：definer + system_write 豁免） ----------
create or replace function public.recalc_post_rating()
returns trigger
language plpgsql
security definer
set search_path = pg_catalog, public
as $$
declare
  v_post_id uuid;
  v_avg numeric;
  v_cnt integer;
begin
  v_post_id := coalesce(new.post_id, old.post_id);  -- DELETE 时 new 为 null
  perform set_config('app.rpc_system_write', 'on', true);  -- 防 guard 拦 rating_avg 变化

  select round(coalesce(avg(value), 0), 1), count(*) into v_avg, v_cnt
  from public.ratings
  where post_id = v_post_id;

  update public.posts
     set rating_avg = v_avg,
         rating = v_avg,          -- 0002 兼容镜像列，repository 读此值
         rating_count = v_cnt
   where id = v_post_id;
  return null;  -- AFTER 触发器
end;
$$;

drop trigger if exists recalc_post_rating on public.ratings;
create trigger recalc_post_rating
  after insert or update or delete on public.ratings
  for each row execute function public.recalc_post_rating();

-- 触发器函数仅由系统调用，不需对用户 grant；收紧公开执行权限
revoke all on function public.recalc_post_rating() from public;
