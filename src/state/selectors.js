/**
 * 纯选择器 / 派生数据（无 React 依赖，便于单元测试）。
 * 内容自 AppContext.jsx 与 DiscoverPage.jsx 原样搬出，行为零改动。
 */

/** 敏感词检测：返回命中的词列表 */
export function detectSensitiveWords(text, words) {
  const content = String(text || '');
  return words.filter((w) => content.includes(w));
}

/** 前台可见内容：正常内容 + 自己提交的待审内容（标记「仅你可见」） */
export function visiblePosts(state) {
  return state.posts.filter((p) => {
    if (p.status === 'normal') return true;
    if (p.status === 'pending-review' && state.auth.isLoggedIn && p.author.name === state.user.name) {
      return true;
    }
    return false;
  });
}

/** 发现页结果：可见内容 → 分类过滤 → 关键词全字段匹配 → 排序 */
export function selectDiscoverResults(state) {
  const { keyword, category, sort } = state.search;
  const kw = keyword.trim().toLowerCase();
  let list = visiblePosts(state);

  if (category !== '全部') {
    list = list.filter((p) => p.category === category);
  }
  if (kw) {
    list = list.filter((p) => {
      const haystack = [p.title, p.summary, p.category, p.author.name, p.author.dept, ...(p.tags || [])]
        .join(' ')
        .toLowerCase();
      return haystack.includes(kw);
    });
  }

  const sorted = [...list];
  if (sort === 'hot') sorted.sort((a, b) => b.reads - a.reads);
  if (sort === 'new') sorted.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  if (sort === 'rating') sorted.sort((a, b) => b.rating - a.rating || b.ratingCount - a.ratingCount);
  return sorted;
}

/* ------------------------------------------------------------------
 * 首页统计纯函数（REQ-P1-01：首页数据真实）
 * 所有统计基于已 hydrate 的 state.posts，不额外请求；真库空时返回空数组，
 * 由组件渲染 EmptyState。hotScore 口径与 seed 一致：favs + reads + ratingCount。
 * ------------------------------------------------------------------ */

/** 热度分：收藏数 + 阅读数 + 评分人数（与 seed 的 hotScore 完全一致） */
export function hotScore(post) {
  return (post.favs || 0) + (post.reads || 0) + (post.ratingCount || 0);
}

/** 已发布并通过审核的帖子（normal） */
export function selectNormalPosts(state) {
  return state.posts.filter((p) => p.status === 'normal');
}

/** 参与部门数：已发布 normal 帖子的作者去重部门（前端兜底，语义 = 参与贡献） */
export function selectParticipatingDeptCount(state) {
  const depts = new Set(
    selectNormalPosts(state)
      .map((p) => p.author?.dept)
      .filter(Boolean)
  );
  return depts.size;
}

/** 今日 Skill Top 10：normal 帖子按 hotScore 降序，取前 limit（默认 10） */
export function selectTopPosts(state, limit = 10) {
  return selectNormalPosts(state)
    .slice()
    .sort((a, b) => hotScore(b) - hotScore(a))
    .slice(0, limit)
    .map((p, i) => ({
      rank: i + 1,
      postId: p.id,
      title: p.title,
      metric: p.favs,
      metricLabel: '收藏',
    }));
}

/** 为你推荐：与 Top10 不重复，按分类多样性取 limit（默认 3） */
export function selectRecommendedPosts(state, limit = 3) {
  const topIds = new Set(selectTopPosts(state).map((item) => item.postId));
  const pool = selectNormalPosts(state).filter((p) => !topIds.has(p.id));
  const bestPerCategory = new Map();
  for (const p of pool) {
    if (!bestPerCategory.has(p.category) || hotScore(p) > hotScore(bestPerCategory.get(p.category))) {
      bestPerCategory.set(p.category, p);
    }
  }
  return Array.from(bestPerCategory.values())
    .sort((a, b) => hotScore(b) - hotScore(a))
    .slice(0, limit)
    .map((p) => ({
      id: `rec-${p.id}`,
      postId: p.id,
      title: p.title,
      subtitle: `${p.category} · ${p.author.dept}-${p.author.name}`,
    }));
}

/** 本周精选：normal 帖子按 hotScore 取前 limit（默认 3），不依赖 hot 字段 */
export function selectFeaturedPosts(state, limit = 3) {
  return selectNormalPosts(state)
    .slice()
    .sort((a, b) => hotScore(b) - hotScore(a))
    .slice(0, limit);
}

/** 最新沉淀：normal 帖子按 createdAt 倒序取前 limit（默认 9） */
export function selectLatestPosts(state, limit = 9) {
  return selectNormalPosts(state)
    .slice()
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
    .slice(0, limit);
}

/**
 * 发布类型 3 选项卡 → 现有 post_type 枚举（REQ-P0-02，不动库）。
 * share / author-maintained 都落 skill；experience-only 落 experience。
 */
export function publishTypeToPostType(publishType) {
  if (publishType === 'experience-only') return 'experience';
  return 'skill';
}
