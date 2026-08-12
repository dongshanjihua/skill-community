-- ============================================================
-- v2.5 REQ-V25-06/07：被收藏通知触发器 + 管理员删帖 RPC + storage 管理员删除策略
-- 前置：0001-0009 已执行（is_admin / guard_audit_log_write / posts.media / posts.acquire 已就绪）
-- 说明：
--   1) notifications 增 related_post_id（FK posts on delete cascade）：被收藏通知关联帖，
--      删帖时该通知级联清除（REQ-07 数据一致性）。
--   2) notify_favorite_author：favorites AFTER INSERT 触发器（security definer），
--      收藏者 ≠ 作者 且 帖子 status='normal' 时插一条 type='favorite' 未读通知；
--      去重口径：同 recipient + type='favorite' + related_post_id 已有未读通知时跳过
--      （PRD Q3：同用户同帖只通知第一次）。
--   3) admin_delete_post：SECURITY DEFINER RPC，事务内 校验管理员 → 先写审计 →
--      再删帖行（FK 级联清 comments/ratings/favorites/view_dedup/likes）→ 返回 storage_url。
--      审计行 target_post_id 随后被 posts on delete set null 置空，审计行保留（PRD Q6）。
--   4) storage「skillhub 管理员删除」策略：放行管理员删他人文件
--      （既有「本人删除」owner=auth.uid() 拦不住管理员删他人帖的文件）。
--   5) 幂等：add column if not exists / create or replace function / drop+create policy+trigger。
--      只创建，由主理人通过 Management API 执行；不修改历史迁移。
-- ============================================================

-- ---------- 1. notifications.related_post_id：被收藏通知关联帖（删帖级联清除） ----------
alter table public.notifications add column if not exists related_post_id uuid
  references public.posts (id) on delete cascade;
create index if not exists idx_notif_related_post on public.notifications (related_post_id);

-- ---------- 2. notify_favorite_author：收藏 → 「被收藏」通知（AFTER INSERT，同事务原子） ----------
create or replace function public.notify_favorite_author()
returns trigger
language plpgsql
security definer
set search_path = pg_catalog, public
as $$
declare
  v_author  uuid;
  v_status  public.post_status;
  v_title   text;
begin
  select author_id, status, title
    into v_author, v_status, v_title
    from public.posts
   where id = new.post_id;

  -- 帖子不存在 / 非 normal / 收藏者就是作者：不通知
  if v_author is null
     or v_status <> 'normal'::public.post_status
     or v_author = new.user_id then
    return null;
  end if;

  -- 去重：同作者同帖已有「未读」favorite 通知时跳过（同用户同帖只通知第一次）
  if exists (
    select 1 from public.notifications n
    where n.recipient_id = v_author
      and n.type = 'favorite'
      and n.related_post_id = new.post_id
      and n.unread = true
  ) then
    return null;
  end if;

  insert into public.notifications (
    recipient_id, type, title, description, unread, created_at, at, related_post_id
  ) values (
    v_author, 'favorite', '你的内容被收藏了',
    '「' || v_title || '」被同事收藏，看看它帮到了谁。',
    true, now(), now(), new.post_id
  );
  return null;
end;
$$;

drop trigger if exists notify_favorite_author on public.favorites;
create trigger notify_favorite_author
  after insert on public.favorites
  for each row execute function public.notify_favorite_author();

-- ---------- 3. admin_delete_post：管理员彻底删除（审计留痕 + 删行级联 + 返回 storage URL） ----------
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
  v_title text;
  v_media  jsonb;
  v_acquire jsonb;
  v_actor_name text;
  v_url text;
begin
  -- ① 管理员校验（RPC 内显式校验；guard_audit_log_write 对 admin 放行）
  if not public.is_admin() then
    raise exception '仅管理员可删除帖子';
  end if;

  select title, media, acquire
    into v_title, v_media, v_acquire
    from public.posts
   where id = p_post_id;
  if v_title is null then
    raise exception '帖子不存在';
  end if;

  select display_name into v_actor_name
    from public.profiles where id = auth.uid();

  -- ② 审计留痕（先写；随后删帖触发 target_post_id → NULL，审计行保留）
  insert into public.audit_logs (
    actor_id, actor_name, actor, action,
    target_post_id, target_title, target, note, created_at, at
  ) values (
    auth.uid(), coalesce(v_actor_name, ''), coalesce(v_actor_name, ''), '删除',
    p_post_id, v_title, v_title, coalesce(p_reason, ''), now(), now()
  );

  -- ③ 删帖：FK 级联清 comments / ratings / favorites / view_dedup / likes；
  --    被收藏通知经 related_post_id on delete cascade 一并清除
  delete from public.posts where id = p_post_id;

  -- ④ 返回 storage 资源 URL（media[] + acquire.file），前端 best-effort 删除
  for v_url in
    select elem->>'url'
      from jsonb_array_elements(coalesce(v_media, '[]'::jsonb)) as elem
     where elem->>'url' is not null
    union all
    select v_acquire->'file'->>'url'
     where v_acquire->'file'->>'url' is not null
  loop
    if v_url <> '' then
      storage_url := v_url;
      return next;
    end if;
  end loop;
end;
$$;

revoke all on function public.admin_delete_post(uuid, text) from public;
grant execute on function public.admin_delete_post(uuid, text) to authenticated;

-- ---------- 4. storage 管理员删除策略（与「本人删除」叠加，管理员可删任意帖文件） ----------
drop policy if exists "skillhub 管理员删除" on storage.objects;
create policy "skillhub 管理员删除"
  on storage.objects for delete to authenticated
  using (bucket_id = 'skillhub' and public.is_admin());
