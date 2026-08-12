// 修复认证：① 补管理员 identity 行 ② 打开邮箱自动确认 ③ 验证登录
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

// 1) 给管理员补 identity 行（与 GoTrue 约定一致：provider_id = user_id::text）
{
  const sql = `
insert into auth.identities (provider_id, user_id, identity_data, provider, last_sign_in_at, created_at, updated_at)
select u.id::text, u.id,
       jsonb_build_object('sub', u.id::text, 'email', u.email, 'email_verified', true, 'phone_verified', false),
       'email', now(), now(), now()
from auth.users u
where u.email = 'admin@skillhub.com'
  and not exists (select 1 from auth.identities i where i.user_id = u.id);`;
  const r = await mgmt('/database/query', 'POST', { query: sql });
  console.log('\n[补管理员 identity] HTTP', r.status, r.text.slice(0, 400));
}

// 2) 直改 auth.config 打开自动确认
{
  const r = await mgmt('/database/query', 'POST', { query: `update auth.config set mailer_autoconfirm = true;` });
  console.log('[update auth.config mailer_autoconfirm] HTTP', r.status, r.text.slice(0, 400));
}

// 3) GET 配置确认
{
  const res = await fetch(`${MGMT}/config/auth`, { headers: { Authorization: `Bearer ${PAT}` } });
  const text = await res.text();
  let json = null; try { json = JSON.parse(text); } catch {}
  console.log('\n[GET config/auth] mailer_autoconfirm =', json?.mailer_autoconfirm, ' disable_signup =', json?.disable_signup);
  console.log(text.slice(0, 200));
}

// 4) 管理员登录
{
  const r = await auth('token?grant_type=password', { email: 'admin@skillhub.com', password: 'Admin@955bfebf' });
  console.log('\n[管理员登录] HTTP', r.status, r.ok ? 'OK' : r.text.slice(0, 300));
}

// 5) 探测用户：注册后看是否自动确认
{
  const probeEmail = `probe_${Date.now()}@skillhub.com`;
  const r = await auth('signup', { email: probeEmail, password: 'Probe@123456' });
  console.log('\n[探测注册] HTTP', r.status, ' email_confirmed_at =', r.json?.user?.email_confirmed_at ?? 'null');
  // 若仍 null，立即 SQL 确认后再登录验证
  if (!r.json?.user?.email_confirmed_at) {
    const c = await mgmt('/database/query', 'POST', { query: `update auth.users set email_confirmed_at = now() where email = '${probeEmail}';` });
    console.log('[SQL 补确认] HTTP', c.status);
  }
  const login = await auth('token?grant_type=password', { email: probeEmail, password: 'Probe@123456' });
  console.log('[探测用户登录] HTTP', login.status, login.ok ? 'OK' : login.text.slice(0, 300));
}
