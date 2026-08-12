// 一次性：执行 0004_profile_employee_no 迁移
const P = process.env.SUPA_PAT;
if (!P) { console.error('need SUPA_PAT'); process.exit(1); }
const r = await fetch('https://api.supabase.com/v1/projects/mnnbpquftzvosyvepixi/database/query', {
  method: 'POST',
  headers: { Authorization: `Bearer ${P}`, 'Content-Type': 'application/json' },
  body: JSON.stringify({ query: 'ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS employee_no text;' }),
});
const text = await r.text();
console.log('HTTP', r.status, text.slice(0, 400));
