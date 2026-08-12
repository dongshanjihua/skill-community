/**
 * 端到端验证：接库后的真实链路（通过 REST API 模拟 App 行为）。
 * 用法：SUPA_PAT=<pat> SUPA_ANON=<anon> node scripts/e2e-verify.mjs
 * 步骤：① 重建管理员（正常 signup，修复直插残缺用户）② 管理员登录
 *       ③ 测试用户注册/登录 ④ 发帖/审核/评论/评分 ⑤ 越权与 RLS 断言 ⑥ 持久性
 */
import { randomBytes } from 'node:crypto';

const PAT = process.env.SUPA_PAT;
const ANON = process.env.SUPA_ANON;
if (!PAT || !ANON) {
  console.error('需要 SUPA_PAT 与 SUPA_ANON 环境变量');
  process.exit(1);
}

const REF = 'mnnbpquftzvosyvepixi';
const MGMT = `https://api.supabase.com/v1/projects/${REF}`;
const URL = `https://${REF}.supabase.co`;

const ADMIN_EMAIL = 'admin@skillhub.com';
const ADMIN_PASS = process.env.ADMIN_PASS || 'Admin@955bfebf';
const TEST_EMAIL = 'tester_' + Date.now() + '@skillhub.com';
const TEST_PASS = 'Test@' + randomBytes(4).toString('hex');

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
  try { json = JSON.parse(text); } catch { /* ignore */ }
  return { status: res.status, ok: res.ok, json, text };
}

async function postgrest(table, opts = {}) {
  const headers = {
    apikey: ANON,
    Authorization: `Bearer ${opts.token || ANON}`,
    'Content-Type': 'application/json',
  };
  if (opts.prefer) headers.Prefer = opts.prefer;
  const url = `${URL}/rest/v1/${table}${opts.query ? '?' + opts.query : ''}`;
  const res = await fetch(url, {
    method: opts.method || 'GET',
    headers,
    body: opts.body ? JSON.stringify(opts.body) : undefined,
  });
  const text = await res.text();
  let json = null;
  try { json = JSON.parse(text); } catch { /* ignore */ }
  return { status: res.status, ok: res.ok, json, text };
}

function log(name, pass, extra = '') {
  console.log(`\n${pass ? 'PASS' : 'FAIL'}  ${name}${extra ? '   [' + extra + ']' : ''}`);
  return pass;
}

let failures = 0;
const check = (name, pass, extra) => { if (!log(name, pass, extra)) failures++; };

// ---------- 0) 重建管理员（正常 signup；修复直插用户的残缺链路） ----------
{
  const del = await mgmt('/database/query', 'POST', { query: `delete from auth.users where email = '${ADMIN_EMAIL}';` });
  check('清理旧管理员（级联删 profiles/identities）', del.ok, `HTTP ${del.status}`);
  if (!del.ok) console.log(del.text.slice(0, 500));
}
{
  const s = await auth('signup', { email: ADMIN_EMAIL, password: ADMIN_PASS, options: { data: { display_name: 'admin' } } });
  check('重新注册管理员（signup 自动确认）', s.ok, `HTTP ${s.status}`);
  if (!s.ok) console.log(s.text.slice(0, 400));
}
{
  const sql = `
alter table public.profiles disable trigger guard_profile_update;
update public.profiles set role = 'admin' where email = '${ADMIN_EMAIL}';
alter table public.profiles enable trigger guard_profile_update;`;
  const r = await mgmt('/database/query', 'POST', { query: sql });
  check('管理员提权 role=admin', r.ok, `HTTP ${r.status}`);
  if (!r.ok) console.log(r.text.slice(0, 500));
}

// ---------- 1) 管理员登录 ----------
let admin = await auth('token?grant_type=password', { email: ADMIN_EMAIL, password: ADMIN_PASS });
check('管理员登录', admin.ok, `HTTP ${admin.status}`);
if (!admin.ok) console.log(admin.text.slice(0, 500));
const adminToken = admin.json?.access_token;

// ---------- 2) 测试用户注册 + 安全补确认 + 登录 ----------
let sign = await auth('signup', { email: TEST_EMAIL, password: TEST_PASS, options: { data: { display_name: 'tester1' } } });
check('注册测试用户 tester1', sign.ok, `HTTP ${sign.status}`);
if (!sign.ok) console.log(sign.text.slice(0, 500));
{
  const c = await mgmt('/database/query', 'POST', { query: `update auth.users set email_confirmed_at = now() where email = '${TEST_EMAIL}' and email_confirmed_at is null;` });
  if (!c.ok) console.log('安全补确认失败:', c.text.slice(0, 300));
}
let tester = await auth('token?grant_type=password', { email: TEST_EMAIL, password: TEST_PASS });
check('测试用户登录', tester.ok, `HTTP ${tester.status}`);
if (!tester.ok) console.log(tester.text.slice(0, 500));
const testerToken = tester.json?.access_token;

let postId = null;

// ---------- 3) E2E 断言 ----------
{
  const r = await postgrest('posts', {
    token: testerToken, method: 'POST', prefer: 'return=representation',
    body: { title: 'E2E 验证帖', category: '效率工具', summary: '端到端验证用', body: '正文内容', type: 'skill' },
  });
  if (r.ok) postId = r.json?.[0]?.id;
  check('测试用户发帖（pending-review）', r.ok && !!postId, `HTTP ${r.status}`);
  if (!r.ok) console.log(r.text.slice(0, 500));
}
{
  const r = await postgrest('posts', { query: `id=eq.${postId}` });
  check('匿名看不到待审核帖', r.ok && (r.json?.length ?? 1) === 0, `HTTP ${r.status}`);
}
{
  const r = await postgrest('posts', {
    token: testerToken, method: 'POST',
    body: { title: '越权帖', category: '效率工具', summary: '', status: 'normal' },
  });
  check('越权发 normal 帖被拒', !r.ok, `HTTP ${r.status}`);
}
{
  const r = await postgrest('posts', {
    token: testerToken, method: 'PATCH', body: { status: 'normal' }, query: `id=eq.${postId}`,
  });
  check('作者自改 normal 被拒', !r.ok, `HTTP ${r.status}`);
}
{
  const r = await postgrest('posts', { token: adminToken, query: `id=eq.${postId}` });
  check('管理员可见待审核帖', r.ok && r.json?.length === 1 && r.json[0].status === 'pending-review', `HTTP ${r.status}`);
}
{
  const r = await postgrest('posts', {
    token: adminToken, method: 'PATCH', prefer: 'return=representation',
    body: { status: 'normal' }, query: `id=eq.${postId}`,
  });
  check('管理员审核通过 normal', r.ok && r.json?.[0]?.status === 'normal', `HTTP ${r.status}`);
  if (!r.ok) console.log(r.text.slice(0, 500));
}
{
  const r = await postgrest('comments', {
    token: testerToken, method: 'POST', prefer: 'return=representation',
    body: { post_id: postId, content: '很好用！' },
  });
  check('测试用户评论', r.ok, `HTTP ${r.status}`);
  if (!r.ok) console.log(r.text.slice(0, 500));
}
{
  const r = await postgrest('ratings', {
    token: testerToken, method: 'POST', prefer: 'return=representation',
    body: { post_id: postId, value: 5 },
  });
  check('测试用户评分 5 星', r.ok, `HTTP ${r.status}`);
  if (!r.ok) console.log(r.text.slice(0, 500));
}
{
  const r = await postgrest('comments', { query: `post_id=eq.${postId}` });
  check('匿名可见评论', r.ok && (r.json?.length ?? 0) >= 1, `HTTP ${r.status}`);
}
{
  const a = await postgrest('audit_logs', { token: testerToken });
  const s = await postgrest('sensitive_words', { token: testerToken });
  check('普通用户读不到审计日志', a.ok && (a.json?.length ?? 1) === 0, `HTTP ${a.status}`);
  check('普通用户读不到敏感词库', s.ok && (s.json?.length ?? 1) === 0, `HTTP ${s.status}`);
}
{
  const r = await postgrest('posts', { query: `id=eq.${postId}` });
  check('帖子刷新后仍存在（normal）', r.ok && r.json?.[0]?.status === 'normal', `HTTP ${r.status}`);
}

console.log(`\n========== E2E 结果：${failures === 0 ? '全部通过 PASS' : failures + ' 项失败 FAIL'} ==========`);
console.log('测试账号: ' + TEST_EMAIL + ' / ' + TEST_PASS);
process.exit(failures === 0 ? 0 : 1);
