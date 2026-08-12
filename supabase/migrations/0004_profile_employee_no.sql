-- 工号字段（用户拍板 Q2：有工号，加可选填字段）
-- 幂等迁移：重复执行不报错。不填则发布页「系统将自动记录」面板显示「—」。
-- 说明：本文件只创建，由主理人通过 Management API 在用户库执行。
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS employee_no text;
