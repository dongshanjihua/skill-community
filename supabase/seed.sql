-- ============================================================
-- 技能社区 / Skill 内享 · 落地版 · 种子数据
-- 文件：supabase/seed.sql
-- 执行顺序：必须在 supabase/migrations/0001_init.sql 之后运行（见其头部说明）
-- ============================================================
--
-- 本文件只写入「默认敏感词」。管理员账号不在 SQL 里硬造（硬造需要 service_role、且不优雅），
-- 改用「后台两步法」，详见下方说明 与同目录的 supabase/seed-admin.sql。
--
-- 【首个管理员创建 · 两步法（owner 在 Supabase 后台操作，无需写代码）】
--   第①步：后台 Authentication → «Add user» 新建用户
--            Email:    admin@skillhub.com
--            Password: 设一个你记得住的密码
--           （注册即触发 handle_new_user 触发器，自动在 profiles 建好一行，role 默认 'user'，
--            且 profiles.email 会同步为 admin@skillhub.com）
--   第②步：跑同目录的 supabase/seed-admin.sql（内容就是下面这条 UPDATE），
--           把该用户提升为管理员：
--            update public.profiles set role = 'admin'
--            where email = 'admin@skillhub.com';
--   ※ 因为 profiles 里同步存了 email 字段，这条语句可直接按邮箱定位，owner 无需查 UUID。
--
-- 提醒：以上两步是「留给 owner 操作的点」。工程师初始化数据库（跑迁移 + 本 seed）后，
--       仍需 owner 在后台建好管理员账号并提升角色，社区才有第一个管理员。
-- ============================================================

-- ---------- 默认敏感词（中文示例，覆盖政治/色情/暴力/欺诈/违禁品/辱骂等常见违规方向） ----------
-- 说明：这是演示级示例词库，owner 可在后台随时增删；发布时由 Edge Function 做服务端二次校验。
-- on conflict (word) do nothing：重复执行本文件也不会报错或产生重复词。
insert into public.sensitive_words (word) values
  ('反动'),
  ('暴恐'),
  ('色情'),
  ('赌博'),
  ('诈骗'),
  ('枪支'),
  ('毒品'),
  ('辱骂'),
  ('贪污'),
  ('泄密')
on conflict (word) do nothing;
