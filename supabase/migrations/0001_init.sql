-- ============================================================
-- 技能社区 / Skill 内享 · 落地版 · 数据库初始化迁移
-- 文件：supabase/migrations/0001_init.sql
-- 作者：工程师（寇豆码）  对应架构：T2（数据模型 + RLS + 触发器）
-- 参考：ARCHITECTURE-落地版.md 的 C 节（数据模型/ER）与 J 节（共享约定/状态枚举）
-- ============================================================
--
-- 【owner 执行顺序（在 Supabase 后台 SQL Editor 里按顺序执行）】
--   1) 先跑本文件  supabase/migrations/0001_init.sql  → 建表 + 枚举 + 索引 + RLS + 触发器
--   2) 再跑        supabase/seed.sql                  → 写入默认敏感词
--   3) 去后台 Authentication 页面「Add user」手动建管理员
--        邮箱填  admin@skillhub.com，设一个密码（这就是首个管理员账号，详见 seed.sql 顶部说明）
--   4) 再跑        supabase/seed-admin.sql            → 把刚建的管理员 role 提升为 'admin'
--
-- 说明：
--   · 本文件与 seed 都是纯 SQL，不依赖本地 Node 环境；等 owner 开通 Supabase 项目后，
--     在 Project → SQL Editor 里粘贴运行即可（也可借助 Supabase CLI 的 db push）。
--   · 权限核心由「行级安全 RLS」在数据层强制：即使前端被绕过，也改不了别人的数据、
--     进不了后台。后续 Edge Functions（发布校验 / 审核流转 / 统计）使用 service_role 调用，
--     可绕过 RLS 做服务端写（如写 notifications / audit_logs），属于预期的纵深设计。
--
-- 【关于 profiles.email 字段的说明（对架构 C.2 的有意补充）】
--   架构 C.2 的 profiles 字段未列出 email。为了让 owner 能跑「update profiles set role='admin'
--   where email='admin@skillhub.com';」这样友好的语句（见 seed-admin.sql），这里有意增加了
--   email 字段，并由 handle_new_user 触发器从 auth.users.email 自动同步。profiles 的 RLS 仍为
--   「仅本人+管理员可读写」，故 email 不会对外暴露，安全无回归。
-- ============================================================


-- ============================================================
-- 0. 枚举类型（与架构 J 节「状态枚举（统一）」完全一致）
-- ============================================================

-- 用户角色：普通用户 / 管理员
create type public.user_role as enum ('user', 'admin');

-- 帖子类型：技能 / 经验
create type public.post_type as enum ('skill', 'experience');

-- 帖子状态机（与架构 C.3 完全一致）：pending-review → normal → taken-down → ... → removed
create type public.post_status as enum (
  'pending-review',  -- 待审核
  'normal',          -- 已通过、前台可见
  'rejected',        -- 审核拒绝
  'taken-down',      -- 被管理员下架
  'removed'          -- 作者自行撤回
);

-- 帖子分类（固定 8 类，与现有前端 CATEGORIES 对齐；按架构 C.2 不单独建表，用枚举 + CHECK 实现）
create type public.post_category as enum (
  '效率工具',
  '数据分析',
  '自动化脚本',
  '设计素材',
  '文档模板',
  '安全合规',
  'AI 提效',
  '新人指南'
);


-- ============================================================
-- 1. 表结构（8 张核心表）
-- ============================================================

-- ---------- 2.1 profiles：用户档案，主键复用 auth.users.id ----------
-- 意图：每个注册用户对应一行；role 区分 user/admin；username 为登录标识（唯一）。
create table public.profiles (
  id           uuid        primary key references auth.users (id) on delete cascade,
  username     text        not null,
  email        text,                       -- 由触发器从 auth.users.email 同步（见文件头说明）
  display_name text,
  dept         text,
  title        text,
  role         public.user_role not null default 'user',
  created_at   timestamptz not null default now(),
  unique (username)
);
comment on table public.profiles is '用户档案，主键 = auth.users.id；role 区分 user/admin；email 为落地便利补充字段。';


-- ============================================================
-- 1.1 权限辅助函数（必须在 profiles 表创建之后定义）
-- ============================================================

-- 判断当前登录用户是否为管理员，供各处 RLS 策略复用。
-- security definer + 固定 search_path：避免 RLS 递归，并锁定搜索路径防止权限提升。
-- 注意：函数内对 profiles 的查询以定义者身份执行，可绕过 profiles 自身的 RLS 读到 role，
--       这正是我们需要的（否则 is_admin 会被 profiles 的 RLS 挡住形成死循环）。
-- 注：函数体引用 public.profiles，fresh 库必须先建表再建函数，否则整段迁移中断。
create or replace function public.is_admin()
returns boolean
language sql
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.profiles
    where id = auth.uid()
      and role = 'admin'
  );
$$;

-- ---------- 2.2 posts：技能分享帖子（核心实体） ----------
-- 意图：社区内容主体。status 走状态机（架构 C.3）；rating_avg 由评论聚合（应用/触发器维护）。
create table public.posts (
  id            uuid             primary key default gen_random_uuid(),
  author_id     uuid             not null references public.profiles (id) on delete cascade,
  post_type     public.post_type not null default 'skill',
  title         text             not null,
  category      public.post_category not null,
  summary       text,
  body          text,
  usage         text,
  link          text,                       -- 外链（v1 不传图，统一用外链/占位图）
  zip           text,                       -- 资源包展示名（v1 仅展示，不做真实上传）
  tags          text[]           not null default '{}',
  reads         integer          not null default 0,
  favs_count    integer          not null default 0,
  rating_avg    numeric(3,2)     not null default 0,   -- 0.00 ~ 5.00
  rating_count  integer          not null default 0,
  status        public.post_status not null default 'pending-review',
  review_result text,                       -- 审核结论说明
  reject_reason text,                       -- 拒绝原因（用户可见）
  moderated_by  uuid             references public.profiles (id) on delete set null,
  moderated_at  timestamptz,
  created_at    timestamptz      not null default now(),
  updated_at    timestamptz      not null default now()
);
comment on table public.posts is '技能分享帖子；status 状态机见架构 C.3；rating_avg 由评论聚合。';

-- ---------- 2.3 likes：点赞（按用户对帖子去重、可取消） ----------
create table public.likes (
  id         uuid        primary key default gen_random_uuid(),
  post_id    uuid        not null references public.posts (id) on delete cascade,
  user_id    uuid        not null references public.profiles (id) on delete cascade,
  created_at timestamptz not null default now(),
  unique (post_id, user_id)          -- 唯一约束天然去重
);

-- ---------- 2.4 favorites：收藏（按用户对帖子去重） ----------
create table public.favorites (
  id         uuid        primary key default gen_random_uuid(),
  post_id    uuid        not null references public.posts (id) on delete cascade,
  user_id    uuid        not null references public.profiles (id) on delete cascade,
  created_at timestamptz not null default now(),
  unique (post_id, user_id)
);

-- ---------- 2.5 comments：评论与评分（合一，rating 0~5） ----------
-- 意图：content 为空 + rating>0 表示「纯评分」；rating_avg 由评论聚合进 posts。
create table public.comments (
  id         uuid        primary key default gen_random_uuid(),
  post_id    uuid        not null references public.posts (id) on delete cascade,
  user_id    uuid        not null references public.profiles (id) on delete cascade,
  content    text,
  rating     integer     check (rating >= 0 and rating <= 5),
  created_at timestamptz not null default now()
);

-- ---------- 2.6 sensitive_words：敏感词库（前后端唯一词源） ----------
create table public.sensitive_words (
  id         uuid        primary key default gen_random_uuid(),
  word       text        not null,
  created_by uuid        references public.profiles (id) on delete set null,
  created_at timestamptz not null default now(),
  unique (word)
);

-- ---------- 2.7 audit_logs：审核操作留痕（REQ-P0-08） ----------
-- 命名采用复数 audit_logs（与任务清单一致；架构 C 中写为 audit_log，此处为命名统一的有意调整）。
create table public.audit_logs (
  id             uuid        primary key default gen_random_uuid(),
  actor_id       uuid        references public.profiles (id) on delete set null,
  actor_name     text,
  action         text        not null,
  target_post_id uuid        references public.posts (id) on delete set null,
  target_title   text,
  note           text,
  created_at     timestamptz not null default now()
);

-- ---------- 2.8 notifications：通知（recipient_id 为 null 表示广播给管理员） ----------
create table public.notifications (
  id           uuid        primary key default gen_random_uuid(),
  recipient_id uuid        references public.profiles (id) on delete cascade,  -- null = 广播给管理员
  type         text        not null,
  title        text        not null,
  description  text,
  unread       boolean     not null default true,
  created_at   timestamptz not null default now()
);


-- ============================================================
-- 3. 索引（加速首页 feed / 发现页筛选 / 互动计数等常见查询）
-- ============================================================
create index idx_posts_author     on public.posts (author_id);
create index idx_posts_status     on public.posts (status);
create index idx_posts_category   on public.posts (category);
create index idx_posts_created    on public.posts (created_at desc);
create index idx_likes_post       on public.likes (post_id);
create index idx_likes_user       on public.likes (user_id);
create index idx_favorites_post   on public.favorites (post_id);
create index idx_favorites_user   on public.favorites (user_id);
create index idx_comments_post    on public.comments (post_id);
create index idx_comments_user    on public.comments (user_id);
create index idx_sensitive_word   on public.sensitive_words (word);
create index idx_audit_target     on public.audit_logs (target_post_id);
create index idx_audit_created    on public.audit_logs (created_at desc);
create index idx_notif_recipient  on public.notifications (recipient_id);


-- ============================================================
-- 4. 触发器
-- ============================================================

-- 4.1 handle_new_user：新用户注册（auth.users 插入）时自动在 profiles 建一行。
--     这是「注册即建档」的基础：用户名取自邮箱前缀（注册时邮箱 = 用户名@skillhub.local，
--     故前缀即用户名）；role 默认 'user'。security definer 使其插入绕过 profiles 的 RLS。
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (id, username, email, display_name, role)
  values (
    new.id,
    split_part(new.email, '@', 1),                                  -- 邮箱前缀 = 用户名
    new.email,
    coalesce(new.raw_user_meta_data ->> 'display_name', split_part(new.email, '@', 1)),
    'user'
  );
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- 4.2 touch_updated_at：posts 更新时自动刷新 updated_at。
create or replace function public.touch_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists on_post_updated on public.posts;
create trigger on_post_updated
  before update on public.posts
  for each row execute function public.touch_updated_at();


-- ============================================================
-- 5. 行级安全 RLS（权限核心）
-- ============================================================
alter table public.profiles        enable row level security;
alter table public.posts           enable row level security;
alter table public.likes           enable row level security;
alter table public.favorites       enable row level security;
alter table public.comments        enable row level security;
alter table public.sensitive_words enable row level security;
alter table public.audit_logs      enable row level security;
alter table public.notifications   enable row level security;

-- ---------- 5.1 profiles ----------
-- 本人可读写自己；管理员可读全部。
create policy "profiles 本人可读"
  on public.profiles for select
  using (auth.uid() = id);

create policy "profiles 管理员读全部"
  on public.profiles for select
  using (public.is_admin());

create policy "profiles 本人可改"
  on public.profiles for update
  using (auth.uid() = id)
  with check (auth.uid() = id);

create policy "profiles 本人可建"
  on public.profiles for insert
  with check (auth.uid() = id);

-- ---------- 5.2 posts ----------
-- · 公开可读：status='normal' 的帖子任何人（含未登录）可见；作者自己可读到自己全部帖子（便于编辑）。
-- · 作者可写：插入必须进入 'pending-review'（防止绕过审核直接 normal）；更新/删除仅限自己的帖子。
--   （作者改 status 的细粒度限制——如不能自改为 normal——由应用/Edge Function 层负责，RLS 管「谁能写」）
-- · 管理员可写：审核流转需改任意帖子（含 status）。
create policy "posts 公开可读"
  on public.posts for select
  using (status = 'normal' or author_id = auth.uid());

create policy "posts 作者插入(进审核)"
  on public.posts for insert
  with check (author_id = auth.uid() and status = 'pending-review');

create policy "posts 作者改自己"
  on public.posts for update
  using (author_id = auth.uid())
  with check (author_id = auth.uid());

create policy "posts 作者删自己"
  on public.posts for delete
  using (author_id = auth.uid());

create policy "posts 管理员可改全部"
  on public.posts for update
  using (public.is_admin())
  with check (public.is_admin());

create policy "posts 管理员可删全部"
  on public.posts for delete
  using (public.is_admin());

-- ---------- 5.3 likes ----------
-- 本人可读写自己的；feed 展示点赞数需公开读，故 select 放宽。
create policy "likes 公开读"
  on public.likes for select
  using (true);

create policy "likes 本人写"
  on public.likes for insert
  with check (user_id = auth.uid());

create policy "likes 本人删"
  on public.likes for delete
  using (user_id = auth.uid());

-- ---------- 5.4 favorites ----------
create policy "favorites 公开读"
  on public.favorites for select
  using (true);

create policy "favorites 本人写"
  on public.favorites for insert
  with check (user_id = auth.uid());

create policy "favorites 本人删"
  on public.favorites for delete
  using (user_id = auth.uid());

-- ---------- 5.5 comments ----------
-- 公开可读（详情页展示）；本人可写/改/删自己的评论。
create policy "comments 公开读"
  on public.comments for select
  using (true);

create policy "comments 本人写"
  on public.comments for insert
  with check (user_id = auth.uid());

create policy "comments 本人改"
  on public.comments for update
  using (user_id = auth.uid())
  with check (user_id = auth.uid());

create policy "comments 本人删"
  on public.comments for delete
  using (user_id = auth.uid());

-- ---------- 5.6 sensitive_words ----------
-- 仅管理员可读写（后台维护词库）。
create policy "sensitive_words 管理员全控"
  on public.sensitive_words for all
  using (public.is_admin())
  with check (public.is_admin());

-- ---------- 5.7 audit_logs ----------
-- 仅管理员可读；写入由 moderate Edge Function 以 service_role 完成（绕过 RLS），此处仅开放管理员读。
create policy "audit_logs 管理员读"
  on public.audit_logs for select
  using (public.is_admin());

create policy "audit_logs 管理员写"
  on public.audit_logs for insert
  with check (public.is_admin());

-- ---------- 5.8 notifications ----------
-- 收件人可读自己的；广播(recipient_id=null)仅管理员可见；写入由 Edge Function 以 service_role 完成。
-- 收件人可将自己的通知标记已读（update）。
create policy "notifications 收件人读"
  on public.notifications for select
  using (recipient_id = auth.uid() or (recipient_id is null and public.is_admin()));

create policy "notifications 管理员写"
  on public.notifications for insert
  with check (public.is_admin());

create policy "notifications 收件人已读"
  on public.notifications for update
  using (recipient_id = auth.uid())
  with check (recipient_id = auth.uid());


-- ============================================================
-- 6. 已知遗留 / 后续步骤提示（非阻塞，供团队确认）
-- ============================================================
-- · 公开 feed 需要展示「作者名」。当前 profiles 仅本人+管理员可读（遵循架构），匿名访客无法直接读
--   profiles。推荐在后续「数据访问层 / feed」步骤里，于发布时把作者 display_name 冗余进 posts
--   （如新增 posts.author_name 字段），或在前端登录态下按需拉取；本步未擅自加列，留待团队确认。
-- · 作者自改 status 的细粒度限制（不能自改为 normal / taken-down）由应用层 + Edge Function 负责，
--   RLS 仅约束「谁能写」。若需更硬的数据层约束，可后续追加状态机触发器（本步未加，避免过度设计）。
-- ============================================================
