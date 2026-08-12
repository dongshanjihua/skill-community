-- ============================================================
-- 技能社区 / Skill 内享 · 落地版 · 管理员提升脚本
-- 文件：supabase/seed-admin.sql
-- 用途：把后台手动创建的管理员用户 role 提升为 'admin'
-- 前置：先按 supabase/seed.sql 顶部「两步法」第①步，在后台 Authentication → Add user
--       建好邮箱为 admin@skillhub.com 的用户（触发器已自动建好 profiles 行）
-- 执行：在 Supabase 后台 SQL Editor 粘贴运行本文件即可（owner 友好，按邮箱定位无需查 UUID）
-- ============================================================

-- 将指定邮箱用户提升为管理员（profiles.email 由注册触发器从 auth.users.email 同步）
update public.profiles
set role = 'admin'
where email = 'admin@skillhub.com';

-- 验证：取消下面注释运行，应返回 1 行且 role = admin
-- select id, username, email, role
-- from public.profiles
-- where email = 'admin@skillhub.com';
