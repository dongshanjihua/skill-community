-- v2.1 需求 B/C：Supabase Storage bucket + RLS 策略
-- 幂等：bucket 用 on conflict do nothing；策略用 create policy if not exists（PG15+，Supabase 现网满足）
-- 安全模型（Q2 拍板）：公开读 + 认证上传/删自己的；UUID 路径防泄露；禁涉密由发布须知承担
-- 只创建，由主理人通过 Management API 在用户库执行。
insert into storage.buckets (id, name, public, file_size_limit)
values ('skillhub', 'skillhub', true, 52428800)  -- 50MB
on conflict (id) do nothing;

-- 公开读：任何人（含 anon）可读 media/ 与 files/ 对象
-- 注：PG 的 CREATE POLICY 无 IF NOT EXISTS，用 DROP IF EXISTS + CREATE 保证幂等
drop policy if exists "skillhub 公开读" on storage.objects;
create policy "skillhub 公开读"
  on storage.objects for select
  using (bucket_id = 'skillhub');

-- 认证用户上传：仅限 media/ 与 files/ 前缀
drop policy if exists "skillhub 认证上传" on storage.objects;
create policy "skillhub 认证上传"
  on storage.objects for insert to authenticated
  with check (
    bucket_id = 'skillhub'
    and (storage.foldername(name))[1] in ('media', 'files')
  );

-- 本人删除：owner = auth.uid()
drop policy if exists "skillhub 本人删除" on storage.objects;
create policy "skillhub 本人删除"
  on storage.objects for delete to authenticated
  using (bucket_id = 'skillhub' and owner = auth.uid());
