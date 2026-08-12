// 验证 v2.3 后端对象（sensitive_hits / record_view / recalc 触发器）
const P = process.env.SUPA_PAT;
const queries = [
  ['functions', "select proname from pg_proc where proname in ('sensitive_hits','record_view','recalc_post_rating') order by proname"],
  ['triggers', "select tgname from pg_trigger where tgname in ('guard_post_write','recalc_post_rating') order by tgname"],
  ['grants_record_view', "select grantee, privilege_type from information_schema.role_routine_grants where routine_name='record_view' order by grantee"],
];
for (const [name, query] of queries) {
  const r = await fetch('https://api.supabase.com/v1/projects/mnnbpquftzvosyvepixi/database/query', {
    method: 'POST',
    headers: { Authorization: `Bearer ${P}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ query }),
  });
  const text = await r.text();
  console.log(`--- ${name} (HTTP ${r.status}) ---`);
  console.log(text.slice(0, 700));
}
