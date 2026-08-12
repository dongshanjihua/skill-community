-- v2.1 需求 C：帖子媒体数组（图片 / 视频 / Live）
-- 幂等迁移：重复执行不报错。只创建，由主理人通过 Management API 在用户库执行。
ALTER TABLE public.posts ADD COLUMN IF NOT EXISTS media jsonb NOT NULL DEFAULT '[]'::jsonb;

COMMENT ON COLUMN public.posts.media IS
  '媒体数组：[{type: image|video|live, url, name, size, mime, width, height, createdAt}]';
