// 一次性：执行指定迁移文件（Management API）
// 用法：node scripts/run-migration.mjs supabase/migrations/0005_posts_media.sql
import { readFile } from 'node:fs/promises';

const P = process.env.SUPA_PAT;
const file = process.argv[2];
if (!P || !file) { console.error('need SUPA_PAT + 迁移文件路径'); process.exit(1); }

const query = await readFile(file, 'utf8');
const r = await fetch('https://api.supabase.com/v1/projects/mnnbpquftzvosyvepixi/database/query', {
  method: 'POST',
  headers: { Authorization: `Bearer ${P}`, 'Content-Type': 'application/json' },
  body: JSON.stringify({ query }),
});
const text = await r.text();
console.log(file, '→ HTTP', r.status, r.ok ? 'OK' : text.slice(0, 600));
