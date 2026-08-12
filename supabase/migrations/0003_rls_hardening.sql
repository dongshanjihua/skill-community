-- ============================================================
-- 技能社区：RLS 与字段能力加固（增量迁移）
-- 前置：依次执行 0001_init.sql、0002_contract_alignment.sql。
-- 说明：RLS 只能限制“哪一行”，字段级防护由触发器和列授权共同承担。
-- ============================================================

-- ---------- 0. 管理员判断函数：固定 search_path，且函数创建在 profiles 表之后 ----------
create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = pg_catalog, public
as $$
  select exists (
    select 1
    from public.profiles
    where id = auth.uid()
      and role = 'admin'::public.user_role
  );
$$;
revoke all on function public.is_admin() from public;
grant execute on function public.is_admin() to anon, authenticated;

-- ---------- 1. 字段级保护触发器 ----------
create or replace function public.guard_profile_update()
returns trigger
language plpgsql
security invoker
set search_path = pg_catalog, public
as $$
begin
  if public.is_admin() then
    return new;
  end if;

  if old.id is distinct from new.id
     or old.username is distinct from new.username
     or old.email is distinct from new.email
     or old.role is distinct from new.role
     or old.created_at is distinct from new.created_at then
    raise exception '普通用户只能修改 display_name、dept、title';
  end if;
  return new;
end;
$$;

drop trigger if exists guard_profile_update on public.profiles;
create trigger guard_profile_update
  before update on public.profiles
  for each row execute function public.guard_profile_update();

create or replace function public.guard_post_write()
returns trigger
language plpgsql
security invoker
set search_path = pg_catalog, public
as $$
begin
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
    -- 管理员审核动作仍应迁移到 RPC/Edge Function，以原子写 audit_logs/notifications。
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

  -- 作者只可编辑仍处于待审核/拒绝/撤回状态的内容；状态流转必须走后续 RPC。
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

create or replace function public.guard_comment_write()
returns trigger
language plpgsql
security invoker
set search_path = pg_catalog, public
as $$
begin
  if new.user_id is distinct from auth.uid() then
    raise exception '评论 user_id 必须是当前用户';
  end if;
  select p.display_name, p.dept
    into new.author_name, new.author_dept
  from public.profiles as p
  where p.id = auth.uid();
  if tg_op = 'INSERT' then
    new.created_at := now();
  end if;
  new.at := new.created_at;
  return new;
end;
$$;

drop trigger if exists guard_comment_write on public.comments;
create trigger guard_comment_write
  before insert or update on public.comments
  for each row execute function public.guard_comment_write();

create or replace function public.guard_audit_log_write()
returns trigger
language plpgsql
security invoker
set search_path = pg_catalog, public
as $$
begin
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

create or replace function public.guard_notification_update()
returns trigger
language plpgsql
security invoker
set search_path = pg_catalog, public
as $$
begin
  if public.is_admin() then
    return new;
  end if;
  if old.id is distinct from new.id
     or old.recipient_id is distinct from new.recipient_id
     or old.type is distinct from new.type
     or old.title is distinct from new.title
     or old.description is distinct from new.description
     or old.created_at is distinct from new.created_at
     or old.at is distinct from new.at then
    raise exception '普通用户只能修改自己通知的 unread 状态';
  end if;
  return new;
end;
$$;

drop trigger if exists guard_notification_update on public.notifications;
create trigger guard_notification_update
  before update on public.notifications
  for each row execute function public.guard_notification_update();

-- ---------- 2. 启用并强制 RLS ----------
alter table public.profiles enable row level security;
alter table public.posts enable row level security;
alter table public.likes enable row level security;
alter table public.favorites enable row level security;
alter table public.comments enable row level security;
alter table public.drafts enable row level security;
alter table public.ratings enable row level security;
alter table public.sensitive_words enable row level security;
alter table public.audit_logs enable row level security;
alter table public.notifications enable row level security;

-- ---------- 3. 删除 0001 中宽松策略 ----------
drop policy if exists "profiles 本人可读" on public.profiles;
drop policy if exists "profiles 管理员读全部" on public.profiles;
drop policy if exists "profiles 本人可改" on public.profiles;
drop policy if exists "profiles 本人可建" on public.profiles;
drop policy if exists "posts 公开可读" on public.posts;
drop policy if exists "posts 作者插入(进审核)" on public.posts;
drop policy if exists "posts 作者改自己" on public.posts;
drop policy if exists "posts 作者删自己" on public.posts;
drop policy if exists "posts 管理员可改全部" on public.posts;
drop policy if exists "posts 管理员可删全部" on public.posts;
drop policy if exists "favorites 公开读" on public.favorites;
drop policy if exists "favorites 本人写" on public.favorites;
drop policy if exists "favorites 本人删" on public.favorites;
drop policy if exists "comments 公开读" on public.comments;
drop policy if exists "comments 本人写" on public.comments;
drop policy if exists "comments 本人改" on public.comments;
drop policy if exists "comments 本人删" on public.comments;
drop policy if exists "sensitive_words 管理员全控" on public.sensitive_words;
drop policy if exists "audit_logs 管理员读" on public.audit_logs;
drop policy if exists "audit_logs 管理员写" on public.audit_logs;
drop policy if exists "notifications 收件人读" on public.notifications;
drop policy if exists "notifications 管理员写" on public.notifications;
drop policy if exists "notifications 收件人已读" on public.notifications;

-- ---------- 4. profiles：本人读、有限修改；管理员可读 ----------
create policy "profiles 本人读"
  on public.profiles for select to authenticated
  using (id = auth.uid());
create policy "profiles 管理员读"
  on public.profiles for select to authenticated
  using (public.is_admin());
create policy "profiles 本人有限修改"
  on public.profiles for update to authenticated
  using (id = auth.uid())
  with check (id = auth.uid());
-- profiles 只允许 auth.users 触发器创建，普通客户端无 INSERT 策略。

-- ---------- 5. posts：公开只读 normal；作者读自己的非公开内容 ----------
create policy "posts 公开读正常内容"
  on public.posts for select to anon, authenticated
  using (status = 'normal'::public.post_status);
create policy "posts 作者读自己的内容"
  on public.posts for select to authenticated
  using (author_id = auth.uid());
create policy "posts 管理员读审核队列"
  on public.posts for select to authenticated
  using (public.is_admin());
create policy "posts 作者提交待审核"
  on public.posts for insert to authenticated
  with check (author_id = auth.uid() and status = 'pending-review'::public.post_status);
create policy "posts 作者编辑可编辑状态"
  on public.posts for update to authenticated
  using (
    author_id = auth.uid()
    and status in (
      'pending-review'::public.post_status,
      'rejected'::public.post_status,
      'removed'::public.post_status
    )
  )
  with check (author_id = auth.uid());
create policy "posts 管理员更新"
  on public.posts for update to authenticated
  using (public.is_admin()) with check (public.is_admin());
create policy "posts 管理员删除"
  on public.posts for delete to authenticated
  using (public.is_admin());
-- 作者撤回/重提需要改变 status，不能靠列级 RLS 安全表达，因此本轮不开放作者 DELETE/状态 UPDATE；
-- 后续必须通过 SECURITY DEFINER RPC 或 Edge Function 校验 allowed transition 后执行。

-- ---------- 6. favorites：收藏记录严格本人隔离 ----------
create policy "favorites 本人读"
  on public.favorites for select to authenticated
  using (user_id = auth.uid());
create policy "favorites 本人新增"
  on public.favorites for insert to authenticated
  with check (user_id = auth.uid());
create policy "favorites 本人删除"
  on public.favorites for delete to authenticated
  using (user_id = auth.uid());

-- ---------- 7. comments：只显示当前可见帖子的评论 ----------
create policy "comments 可见帖子读"
  on public.comments for select to anon, authenticated
  using (
    exists (
      select 1 from public.posts as p
      where p.id = comments.post_id
        and (
          p.status = 'normal'::public.post_status
          or p.author_id = auth.uid()
          or public.is_admin()
        )
    )
  );
create policy "comments 本人新增到正常帖子"
  on public.comments for insert to authenticated
  with check (
    user_id = auth.uid()
    and exists (
      select 1 from public.posts as p
      where p.id = comments.post_id
        and p.status = 'normal'::public.post_status
    )
  );
create policy "comments 本人删除"
  on public.comments for delete to authenticated
  using (user_id = auth.uid());
-- 评论不开放 UPDATE，避免修改 user_id/post_id；修正内容采用删除后重发。

-- ---------- 8. drafts / ratings：owner-only ----------
create policy "drafts 本人读"
  on public.drafts for select to authenticated using (user_id = auth.uid());
create policy "drafts 本人新增"
  on public.drafts for insert to authenticated with check (user_id = auth.uid());
create policy "drafts 本人修改"
  on public.drafts for update to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy "drafts 本人删除"
  on public.drafts for delete to authenticated using (user_id = auth.uid());

create policy "ratings 本人读"
  on public.ratings for select to authenticated using (user_id = auth.uid());
create policy "ratings 本人新增"
  on public.ratings for insert to authenticated with check (user_id = auth.uid());
create policy "ratings 本人修改"
  on public.ratings for update to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy "ratings 本人删除"
  on public.ratings for delete to authenticated using (user_id = auth.uid());

-- ---------- 9. 敏感词：选择“仅管理员读取”策略 ----------
-- 普通前端继续使用本地常量做即时提示；发布必须由 RPC/Edge Function 读取真词库二次校验。
-- 词库不向 anon/authenticated 普通用户开放，避免暴露完整拦截规则。
create policy "sensitive_words 仅管理员读取"
  on public.sensitive_words for select to authenticated using (public.is_admin());
create policy "sensitive_words 仅管理员新增"
  on public.sensitive_words for insert to authenticated with check (public.is_admin());
create policy "sensitive_words 仅管理员修改"
  on public.sensitive_words for update to authenticated
  using (public.is_admin()) with check (public.is_admin());
create policy "sensitive_words 仅管理员删除"
  on public.sensitive_words for delete to authenticated using (public.is_admin());

-- ---------- 10. audit_logs：仅管理员，actor_id 强制 auth.uid() ----------
create policy "audit_logs 仅管理员读"
  on public.audit_logs for select to authenticated using (public.is_admin());
create policy "audit_logs 仅管理员写"
  on public.audit_logs for insert to authenticated with check (public.is_admin());
-- 不开放客户端 UPDATE/DELETE，审计记录只追加。

-- ---------- 11. notifications：个人通知与管理员广播隔离 ----------
create policy "notifications 本人读"
  on public.notifications for select to authenticated
  using (recipient_id = auth.uid());
create policy "notifications 管理员读广播"
  on public.notifications for select to authenticated
  using (recipient_id is null and public.is_admin());
create policy "notifications 管理员新增"
  on public.notifications for insert to authenticated
  with check (public.is_admin());
create policy "notifications 本人更新"
  on public.notifications for update to authenticated
  using (recipient_id = auth.uid())
  with check (recipient_id = auth.uid());
-- 普通用户看不到 recipient_id=null 的管理员内部广播，也不能修改广播已读状态。

-- ---------- 12. 最小对象授权 ----------
-- Supabase 通常已给 public schema 默认表权限；这里显式收紧敏感对象和只读视图。
revoke all on public.audit_logs from anon;
revoke all on public.sensitive_words from anon;
revoke insert, update, delete on public.reviews from anon, authenticated;
revoke insert, update, delete on public.audit_log from anon, authenticated;
grant select on public.reviews to authenticated;
grant select on public.audit_log to authenticated;
