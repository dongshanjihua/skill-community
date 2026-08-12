import { createClient } from '@supabase/supabase-js';
import fs from 'node:fs';
const env = fs.readFileSync('.env', 'utf8');
const url = (env.match(/VITE_SUPABASE_URL=(.+)/) || [])[1]?.trim();
const anon = (env.match(/VITE_SUPABASE_ANON_KEY=(.+)/) || [])[1]?.trim();
const sb = createClient(url, anon);
// 1) 表存在性：select 应 200 空数组（表存在）
const r0 = await sb.from('view_dedup').select('*').limit(1);
console.log('[1] select view_dedup ->', r0.status, r0.error?.message || 'OK', 'rows=', r0.data?.length ?? 'n/a');
// 2) RLS 判定：insert 不存在的 post_id —— 若 RLS 收紧 → permission denied；若 RLS 放行 → FK 违反
const badUuid = '11111111-2222-3333-4444-555555555555';
const r1 = await sb.from('view_dedup').insert({ post_id: badUuid, user_id: badUuid });
console.log('[2] insert view_dedup(bad fk) ->', r1.status, '|', r1.error?.message || 'NO_ERROR(成功?! 可能FK未生效或RLS放行)');
// 3) 对比：sensitive_words anon select（0003 有 admin 策略 → 预期被拒 401/403）
const r2 = await sb.from('sensitive_words').select('*').limit(1);
console.log('[3] select sensitive_words(anon) ->', r2.status, r2.error?.message || 'OK');
// 4) posts anon select（0003 有公开读 normal → 预期 200）
const r3 = await sb.from('posts').select('id').limit(1);
console.log('[4] select posts(anon) ->', r3.status, r3.error?.message || 'OK');
