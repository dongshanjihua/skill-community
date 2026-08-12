// 清理 E2E/探测产生的测试数据（tester_* / probe_* 用户及其级联数据）
// 用法：SUPA_PAT=<pat> node scripts/cleanup-testdata.mjs
const PAT = process.env.SUPA_PAT;
const REF = 'mnnbpquftzvosyvepixi';
const res = await fetch(`https://api.supabase.com/v1/projects/${REF}/database/query`, {
  method: 'POST',
  headers: { Authorization: `Bearer ${PAT}`, 'Content-Type': 'application/json' },
  body: JSON.stringify({
    query: `delete from auth.users
      where (email like 'tester\\_%@skillhub.com' or email like 'probe\\_%@skillhub.com')
        and email <> 'admin@skillhub.com';`,
  }),
});
const text = await res.text();
console.log('HTTP', res.status, text.slice(0, 500));
