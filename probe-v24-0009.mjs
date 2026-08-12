import { createClient } from '@supabase/supabase-js';
import fs from 'node:fs';
const env = fs.readFileSync('.env', 'utf8');
const url = (env.match(/VITE_SUPABASE_URL=(.+)/) || [])[1]?.trim();
const anon = (env.match(/VITE_SUPABASE_ANON_KEY=(.+)/) || [])[1]?.trim();
if (!url || !anon) { console.log('ENV_MISSING'); process.exit(0); }
const sb = createClient(url, anon);
const r1 = await sb.from('view_dedup').select('*').limit(1);
console.log('VIEW_DEDUP_SELECT status:', r1.status, '| error:', r1.error?.message || 'NONE', '| data:', JSON.stringify(r1.data));
const r2 = await sb.rpc('record_view', { p_post_id: '00000000-0000-0000-0000-000000000000' });
console.log('RECORD_VIEW_ANON status:', r2.status, '| error:', r2.error?.message || 'NONE');
