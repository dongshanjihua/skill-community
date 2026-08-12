/**
 * Supabase 客户端统一入口（后端连接配置）
 * ------------------------------------------------------------
 * 本文件是「技能社区 / Skill 内享」落地版后续所有后端调用的统一入口。
 * 无论是认证（登录/注册）、数据库的增删改查，还是调用 Edge Functions，
 * 都应从本文件导入 `supabase` 实例，不要在各处自行 createClient。
 *
 * 环境变量说明（在 .env 中配置，可参考 .env.example）：
 *   - VITE_SUPABASE_URL       ：Supabase 项目的 Project URL
 *   - VITE_SUPABASE_ANON_KEY  ：Supabase 项目的 anon public key（公开的，可暴露在前端）
 *
 * 密钥从哪来？
 *   登录 Supabase 后台（https://supabase.com/dashboard）→ 打开你的项目 →
 *   左侧菜单 「Project Settings」→「API」页面，即可看到：
 *     · Project URL        → 填到 VITE_SUPABASE_URL
 *     · anon public key    → 填到 VITE_SUPABASE_ANON_KEY
 *   把 .env.example 复制为 .env 并填入即可；未配置时应用仍可构建、可启动，不会白屏。
 * ------------------------------------------------------------
 */

// 静态导入 Supabase 客户端工厂函数。
// 注意：仅导入函数本身不会发起任何网络请求，也不会因 env 缺失而报错，
// 真正的连接延迟到 createClient(...) 调用时才建立，因此可安全放在模块顶层。
import { createClient } from '@supabase/supabase-js';

// Vite 通过 import.meta.env 注入以 VITE_ 开头的环境变量（构建时内联，运行时即常量）
const SUPABASE_URL = import.meta.env.VITE_SUPABASE_URL ?? '';
const SUPABASE_ANON_KEY = import.meta.env.VITE_SUPABASE_ANON_KEY ?? '';

// 判断环境变量是否已正确配置：URL 和 anon key 都非空才算「已接入后端」
export const isSupabaseConfigured = Boolean(SUPABASE_URL && SUPABASE_ANON_KEY);

// 项目 URL（v2.4 XHR 直传 Storage 使用：{SUPABASE_URL}/storage/v1/object/{bucket}/{path}）
export { SUPABASE_URL };

/**
 * Supabase 客户端实例。
 *
 * 兜底逻辑（关键）：
 *   - 当 VITE_SUPABASE_URL 或 VITE_SUPABASE_ANON_KEY 缺失（owner 尚未开通
 *     Supabase 账号、尚未填写 .env）时，不 throw、不白屏，而是把 supabase 置为 null，
 *     并由 isSupabaseConfigured = false 明确告知调用方「后端尚未接入」。
 *   - 这样应用在「占位 env」状态下依然可以构建、启动、渲染前端页面，
 *     只是涉及后端的能力（登录、读写数据）暂时不可用，待填入真实密钥后即可启用。
 *   - 后续所有调用方都应先检查 isSupabaseConfigured，为 false 时给出友好提示或走降级逻辑。
 */
export const supabase = isSupabaseConfigured
  ? createClient(SUPABASE_URL, SUPABASE_ANON_KEY)
  : null;
