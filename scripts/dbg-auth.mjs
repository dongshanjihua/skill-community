// 临时调试：检查 auth 状态，定位管理员登录 500 与测试用户未确认问题
import { randomBytes } from 'node:crypto';

const PAT = process.env.SUPA_PAT;
const ANON = process.env.SUPA_ANON;
const REF = 'mnnbpquftzvosyvepixi';
const MGMT = `https://api.supabase.com/v1/projects/${REF}`;
const URL = `https://${REF}.supabase.co`;

async function mgmt(path, method = 'POST', body) {
  const res = await fetch(MGMT + path, {
    method,
    headers: { Authorization: `Bearer ${PAT}`, 'Content-Type': 'application/json' },
    body: body ? JSON.stringify(body) : undefined,
  });
  const text = await res.text();
  return { status: res.status, ok: res.ok, text };
}

async function auth(ep, body) {
  const res = await fetch(`${URL}/auth/v1/${ep}`, {
    method: 'POST',
    headers: { apikey: ANON, 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  const text = await res.text();
  let json = null;
  try { json = JSON.parse(text); } catch {}
  return { status: res.status, ok: res.ok, json, text };
}

// 1) 重放 PATCH 配置并完整打印响应
{
  const r = await mgmt('/config/auth', 'PATCH', { mailer_autoconfirm: true });
  console.log('\n[PATCH config/auth] HTTP', r.status, r.text.slice(0, 800));
}

// 2) 查询 auth.users 相关行
{
  const r = await mgmt('/database/query', 'POST', {
    query: `select email, id, email_confirmed_at, confirmed_at, length(encrypted_password) as pw_len, is_sso_user, raw_app_meta_data from auth.users order by created_at`,
  });
  console.log('\n[auth.users] HTTP', r.status);
  console.log(r.text.slice(0, 2000));
}

// 3) 查询 auth.identities
{
  const r = await mgmt('/database/query', 'POST', {
    query: `select provider, email, user_id, identity_data from auth.identities order by created_at`,
  });
  console.log('\n[auth.identities] HTTP', r.status);
  console.log(r.text.slice(0, 2000));
}

// 4) 重试管理员登录（.com）
{
  const r = await auth('token?grant_type=password', { email: 'admin@skillhub.com', password: 'Admin@955bfebf' });
  console.log('\n[管理员登录 .com] HTTP', r.status, r.text.slice(0, 400));
}
// 5) 重试管理员登录（.local，理论上应失败——用户已改名）
{
  const r = await auth('token?grant_type=password', { email: 'admin@skillhub.local', password: 'Admin@955bfebf' });
  console.log('[管理员登录 .local] HTTP', r.status, r.text.slice(0, 300));
}
// 6) 重试测试用户登录
{
  const r = await auth('token?grant_type=password', { email: 'tester1@skillhub.com', password: 'Test@10c93678' });
  console.log('[测试用户登录] HTTP', r.status, r.text.slice(0, 400));
}
// 7) 直接 SQL 确认测试用户邮箱，再登录
{
  const r = await mgmt('/database/query', 'POST', {
    query: `update auth.users set email_confirmed_at = coalesce(email_confirmed_at, now()) where email = 'tester1@skillhub.com';`,
  });
  console.log('\n[SQL 确认 tester 邮箱] HTTP', r.status, r.text.slice(0, 500));
  const login = await auth('token?grant_type=password', { email: 'tester1@skillhub.com', password: 'Test@10c93678' });
  console.log('[确认后再登录 tester] HTTP', login.status, login.text.slice(0, 400));
}
