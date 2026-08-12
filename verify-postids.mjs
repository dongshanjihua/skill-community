/**
 * 临时验证脚本：确认 HOME_TOP10 / HOME_RECOMMENDED 的每个 postId 都能在 POSTS 中找到。
 * 运行后删除。
 */
import { POSTS, HOME_TOP10, HOME_RECOMMENDED } from './src/data/mockData.js';

const postIds = new Set(POSTS.map((p) => p.id));

console.log('=== POSTS 总数 ===', POSTS.length);
console.log('=== HOME_TOP10 ===');
let danglingTop10 = 0;
for (const item of HOME_TOP10) {
  const exists = postIds.has(item.postId);
  if (!exists) danglingTop10++;
  const post = POSTS.find((p) => p.id === item.postId);
  console.log(
    `  #${item.rank} postId=${item.postId} exists=${exists} | "${item.title}" | ${item.metric} ${item.metricLabel} | category=${post?.category}`
  );
}

console.log('\n=== HOME_RECOMMENDED ===');
let danglingRec = 0;
for (const item of HOME_RECOMMENDED) {
  const exists = postIds.has(item.postId);
  if (!exists) danglingRec++;
  const post = POSTS.find((p) => p.id === item.postId);
  console.log(
    `  id=${item.id} postId=${item.postId} exists=${exists} | "${item.title}" | subtitle="${item.subtitle}" | category=${post?.category}`
  );
}

const totalDangling = danglingTop10 + danglingRec;
console.log(`\n=== 悬空 postId 总数: ${totalDangling} ===`);
console.log(`IS_PASS: ${totalDangling === 0 ? 'YES' : 'NO'}`);
