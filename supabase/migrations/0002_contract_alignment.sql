-- ============================================================
-- 技能社区：前端 repository 与数据库契约对齐（增量迁移）
-- 前置：必须先执行 0001_init.sql；本文件不修改历史迁移。
-- 原则：数据库 UUID 是唯一主键格式，离线 seed 的 p01/d01 等字符串不得导入真库。
-- ============================================================

-- ---------- 1. 草稿：完整正文仅归作者所有 ----------
create table if not exists public.drafts (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid not null default auth.uid() references auth.users (id) on delete cascade,
  title      text not null default '',
  category   public.post_category,
  type       public.post_type not null default 'skill',
  summary    text not null default '',
  body       text not null default '',
  usage      text not null default '',
  link       text,
  zip        text,
  tags       text[] not null default '{}',
  words      integer not null default 0 check (words >= 0),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
comment on table public.drafts is '用户草稿；user_id 为权威所有者，UUID 由数据库生成。';
create index if not exists idx_drafts_user_updated
  on public.drafts (user_id, updated_at desc);

-- ---------- 2. 独立评分：同一用户对同一帖子仅一条 ----------
create table if not exists public.ratings (
  id         uuid primary key default gen_random_uuid(),
  post_id    uuid not null references public.posts (id) on delete cascade,
  user_id    uuid not null default auth.uid() references auth.users (id) on delete cascade,
  value      integer not null check (value between 1 and 5),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint ratings_post_user_key unique (post_id, user_id)
);
comment on table public.ratings is '独立评分；value 仅允许 1 到 5，post_id + user_id 唯一。';
create index if not exists idx_ratings_user_created
  on public.ratings (user_id, created_at desc);
create index if not exists idx_ratings_post
  on public.ratings (post_id);

-- ---------- 3. posts：保留 0001 字段，同时提供 repository 兼容列 ----------
alter table public.posts add column if not exists type public.post_type;
alter table public.posts add column if not exists author_name text;
alter table public.posts add column if not exists author_dept text;
alter table public.posts add column if not exists points text[] not null default '{}';
alter table public.posts add column if not exists favs integer not null default 0;
alter table public.posts add column if not exists rating numeric(3,2) not null default 0;
alter table public.posts add column if not exists hot boolean not null default false;
alter table public.posts add column if not exists acquire jsonb not null default '{}'::jsonb;
alter table public.posts alter column author_id set default auth.uid();

-- 新旧字段双向兼容的初始回填；后续写入由 0003 触发器维护权威字段。
update public.posts
set type = coalesce(type, post_type),
    favs = greatest(favs, favs_count),
    rating = greatest(rating, rating_avg),
    acquire = case
      when acquire = '{}'::jsonb then jsonb_build_object(
        'link', coalesce(link, ''),
        'zip', coalesce(zip, ''),
        'guide', '[]'::jsonb
      )
      else acquire
    end
where type is null
   or favs <> favs_count
   or rating <> rating_avg
   or acquire = '{}'::jsonb;

alter table public.posts alter column type set default 'skill';
alter table public.posts alter column type set not null;

comment on column public.posts.post_type is '数据库权威帖子类型；type 为 repository 兼容镜像。';
comment on column public.posts.favs_count is '数据库权威收藏计数；favs 为 repository 兼容镜像，客户端不可写。';
comment on column public.posts.rating_avg is '数据库权威评分均值；rating 为 repository 兼容镜像，客户端不可写。';
comment on column public.posts.acquire is 'repository 获取方式兼容 JSON；服务端发布流程负责校验 link/zip/guide。';

-- ---------- 4. comments：作者快照仅展示，身份与时间以 user_id/created_at 为准 ----------
alter table public.comments add column if not exists author_name text;
alter table public.comments add column if not exists author_dept text;
alter table public.comments add column if not exists at timestamptz;
alter table public.comments alter column user_id set default auth.uid();
update public.comments set at = created_at where at is null;
comment on column public.comments.author_name is '展示快照；不可作为身份依据。';
comment on column public.comments.author_dept is '展示快照；不可作为身份依据。';
comment on column public.comments.at is 'repository 兼容时间；created_at 才是权威时间。';

-- ---------- 5. audit_logs / notifications：展示字段兼容 ----------
alter table public.audit_logs add column if not exists at timestamptz;
alter table public.audit_logs add column if not exists actor text;
alter table public.audit_logs add column if not exists target text;
update public.audit_logs
set at = coalesce(at, created_at),
    actor = coalesce(actor, actor_name),
    target = coalesce(target, target_title)
where at is null or actor is null or target is null;
comment on table public.audit_logs is '唯一权威审计表（复数名）；audit_log 仅为只读兼容视图。';

alter table public.notifications add column if not exists at timestamptz;
update public.notifications set at = created_at where at is null;
comment on column public.notifications.at is 'repository 兼容时间；created_at 才是权威时间。';

-- ---------- 6. 安全只读兼容视图 ----------
-- security_invoker 使查询继续受基础表 RLS 约束，不以视图 owner 绕过策略。
create or replace view public.reviews
with (security_invoker = true)
as
select
  c.id,
  c.post_id,
  p.title as post_title,
  c.user_id,
  c.content,
  c.created_at as at,
  coalesce(c.rating, 0) as rating
from public.comments as c
join public.posts as p on p.id = c.post_id
where c.user_id = auth.uid();
comment on view public.reviews is '我的评价只读视图；显式按 auth.uid() 过滤，并继续受基础表 RLS 约束。';

create or replace view public.audit_log
with (security_invoker = true)
as
select
  id,
  coalesce(at, created_at) as at,
  coalesce(actor, actor_name, '') as actor,
  action,
  coalesce(target, target_title, '') as target,
  note
from public.audit_logs;
comment on view public.audit_log is '旧 repository 的只读兼容别名；新代码必须使用 public.audit_logs。';
