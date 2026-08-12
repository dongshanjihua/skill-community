// 分开查询，确认 bucket / 策略 / media 列
const P = process.env.SUPA_PAT;
const queries = [
  ['bucket', "select id, public, file_size_limit from storage.buckets where id='skillhub'"],
  ['policies', "select policyname from pg_policies where schemaname='storage' and tablename='objects' order by policyname"],
  ['media_col', "select column_name from information_schema.columns where table_schema='public' and table_name='posts' and column_name='media'"],
];
for (const [name, query] of queries) {
  const r = await fetch('https://api.supabase.com/v1/projects/mnnbpquftzvosyvepixi/database/query', {
    method: 'POST',
    headers: { Authorization: `Bearer ${P}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ query }),
  });
  const text = await r.text();
  console.log(`--- ${name} (HTTP ${r.status}) ---`);
  console.log(text.slice(0, 600));
}
