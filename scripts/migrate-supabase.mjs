/**
 * 一次性脚本：通过 Supabase Management API 代跑迁移 + 建管理员 + 提权 + 验证。
 * 用法：SUPA_PAT=<personal access token> node scripts/migrate-supabase.mjs
 * 注意：令牌只从环境变量读取，绝不写盘；用完请在 Supabase 后台撤销该令牌。
 */
import { readFile } from 'node:fs/promises';

const PAT = process.env.SUPA_PAT;
if (!PAT) {
  console.error('缺少 SUPA_PAT 环境变量');
  process.exit(1);
}

const REF = 'mnnbpquftzvosyvepixi';
const BASE = `https://api.supabase.com/v1/projects/${REF}`;

async function api(path, body) {
  const res = await fetch(BASE + path, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${PAT}`,
      'Content-Type': 'application/json',
    },
    body: body ? JSON.stringify(body) : undefined,
  });
  const text = await res.text();
  let json = null;
  try { json = JSON.parse(text); } catch { /* 非 JSON 响应 */ }
  return { status: res.status, ok: res.ok, json, text };
}

function show(name, r) {
  console.log(`\n===== ${name} → HTTP ${r.status} ${r.ok ? 'OK' : 'FAIL'} =====`);
  if (r.ok) {
    const preview = r.text.length > 400 ? r.text.slice(0, 400) + '…' : r.text;
    console.log(preview || '(无返回内容，DDL 正常执行)');
  } else {
    console.log(r.text.slice(0, 1000));
  }
}

const skipMigrations = process.argv.includes('--skip-migrations');
if (!skipMigrations) {
  // ---------- 1) 迁移 + 种子（严格按顺序） ----------
  const files = [
    'supabase/migrations/0001_init.sql',
    'supabase/migrations/0002_contract_alignment.sql',
    'supabase/migrations/0003_rls_hardening.sql',
    'supabase/seed.sql',
  ];
  for (const f of files) {
    const sql = await readFile(f, 'utf8');
    const r = await api('/database/query', { query: sql });
    show(f, r);
  }
} else {
  console.log('\n===== 跳过迁移（--skip-migrations），只跑建管理员 + 提权 + 验证 =====');
}

// ---------- 2) 创建管理员账号（直接写 auth.users：绕过邮箱校验且已确认） ----------
const crypto = await import('node:crypto');
const adminPass = 'Admin@' + crypto.randomBytes(4).toString('hex');
const adminEmail = 'admin@skillhub.local';
const createUserSql = `insert into auth.users (
  instance_id, id, aud, role, email, encrypted_password,
  email_confirmed_at, confirmation_sent_at,
  raw_app_meta_data, raw_user_meta_data,
  created_at, updated_at, last_sign_in_at
) values (
  '00000000-0000-0000-0000-000000000000',
  gen_random_uuid(),
  'authenticated', 'authenticated',
  '${adminEmail}',
  crypt('${adminPass}', gen_salt('bf')),
  now(), now(),
  '{"provider":"email","providers":["email"]}'::jsonb,
  '{}'::jsonb,
  now(), now(), now()
)
on conflict (email) do update set
  encrypted_password = excluded.encrypted_password,
  email_confirmed_at = excluded.email_confirmed_at,
  updated_at = now();`;
const rCreate = await api('/database/query', { query: createUserSql });
show('创建管理员用户（直接写 auth.users）', rCreate);
console.log('ADMIN_PASSWORD=' + adminPass);

// ---------- 3) 提权为 admin（临时禁用 guard 触发器，绕过引导期死锁后恢复） ----------
const promoteSql = `
alter table public.profiles disable trigger guard_profile_update;
update public.profiles set role = 'admin' where email = '${adminEmail}';
alter table public.profiles enable trigger guard_profile_update;`;
const rAdmin = await api('/database/query', { query: promoteSql });
show('提权 role=admin（临时禁用 guard 触发器）', rAdmin);

// ---------- 4) 验证 ----------
const checks = [
  ['public 表清单', "select table_name from information_schema.tables where table_schema='public' and table_type='BASE TABLE' order by table_name"],
  ['管理员账号', "select username, email, role from public.profiles where email = 'admin@skillhub.local'"],
  ['敏感词数量', 'select count(*) as cnt from public.sensitive_words'],
  ['RLS 策略数', "select count(*) as cnt from pg_policies where schemaname='public'"],
];
for (const [name, sql] of checks) {
  const r = await api('/database/query', { query: sql });
  console.log(`\n--- 验证: ${name} ---`);
  if (r.ok) console.log(r.text.slice(0, 800));
  else console.log('FAIL: ' + r.text.slice(0, 500));
}
