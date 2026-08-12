/**
 * 技能社区原型 —— 核心交互逻辑单元测试
 * 覆盖：搜索过滤 / 收藏 / 评分 / 发布拦截 / 审核流转 / 权限门 / 内容可见性
 * 全部基于 seed / constants 真实数据，不 mock 业务逻辑。
 */
import { describe, it, expect } from 'vitest';
import { reducer, initialState } from './reducer.js';
import { detectSensitiveWords, visiblePosts, selectDiscoverResults } from './selectors.js';
import { POSTS, CURRENT_USER } from '../data/seed.js';
import { SENSITIVE_WORDS } from '../data/constants.js';

// ---------- 测试夹具 ----------

/** 已登录（普通用户）状态 */
const loggedIn = (patch = {}) => ({
  ...initialState,
  auth: { isLoggedIn: true, role: 'user' },
  ...patch,
});

/** 已登录（管理员）状态 */
const asAdmin = (patch = {}) => ({
  ...initialState,
  auth: { isLoggedIn: true, role: 'admin' },
  ...patch,
});

/** 按关键词构造搜索状态 */
const withSearch = (base, patch) => ({ ...base, search: { ...base.search, ...patch } });

const findPost = (state, id) => state.posts.find((p) => p.id === id);
const idsOf = (list) => list.map((p) => p.id);

// ---------- 1. 搜索过滤 ----------

describe('搜索过滤（SET_SEARCH + selectDiscoverResults）', () => {
  it('SET_SEARCH 只覆盖传入的字段，其余搜索条件保持不变', () => {
    const next = reducer(initialState, { type: 'SET_SEARCH', patch: { keyword: '周报' } });
    expect(next.search.keyword).toBe('周报');
    expect(next.search.category).toBe('全部');
    expect(next.search.sort).toBe('hot');
  });

  it('关键词命中标题/摘要/标签时返回对应内容', () => {
    const state = reducer(initialState, { type: 'SET_SEARCH', patch: { keyword: '周报' } });
    const results = selectDiscoverResults(state);
    expect(results.length).toBe(2);
    expect(idsOf(results).sort()).toEqual(['p03', 'p04']);
    results.forEach((p) => {
      const haystack = [p.title, p.summary, p.category, p.author.name, p.author.dept, ...(p.tags || [])].join(' ');
      expect(haystack).toContain('周报');
    });
  });

  it('关键词大小写不敏感（Excel / excel / EXCEL 结果一致）', () => {
    const base = ['Excel', 'excel', 'EXCEL'].map((kw) =>
      idsOf(selectDiscoverResults(withSearch(initialState, { keyword: kw })))
    );
    expect(base[1]).toEqual(base[0]);
    expect(base[2]).toEqual(base[0]);
    expect(base[0].length).toBeGreaterThan(0);
  });

  it('搜索仅在「前台可见内容」中进行：已下架内容不会被搜出来', () => {
    // 「脱敏」在 mock 数据中命中 p12(normal) 与 p25(taken-down)
    const results = idsOf(selectDiscoverResults(withSearch(initialState, { keyword: '脱敏' })));
    expect(results).toContain('p12');
    expect(results).not.toContain('p25');
  });

  it('无匹配关键词时返回空数组（对应「搜索无结果」空态）', () => {
    const results = selectDiscoverResults(withSearch(initialState, { keyword: '这是一个绝不会命中的关键词zzz' }));
    expect(results).toEqual([]);
  });

  it('关键词前后空格被忽略', () => {
    const trimmed = idsOf(selectDiscoverResults(withSearch(initialState, { keyword: '  周报  ' })));
    expect(trimmed.sort()).toEqual(['p03', 'p04']);
  });

  it('分类过滤：结果全部属于选中分类', () => {
    const results = selectDiscoverResults(withSearch(initialState, { category: '数据分析' }));
    expect(results.length).toBeGreaterThan(0);
    results.forEach((p) => expect(p.category).toBe('数据分析'));
  });

  it('分类 + 关键词可叠加，互斥条件下返回空', () => {
    const results = selectDiscoverResults(withSearch(initialState, { keyword: '周报', category: '安全合规' }));
    expect(results).toEqual([]);
  });

  it('排序：hot 按阅读量降序、rating 按评分降序、new 按创建时间降序', () => {
    const hot = selectDiscoverResults(withSearch(initialState, { sort: 'hot' }));
    const rating = selectDiscoverResults(withSearch(initialState, { sort: 'rating' }));
    const fresh = selectDiscoverResults(withSearch(initialState, { sort: 'new' }));
    for (let i = 1; i < hot.length; i += 1) expect(hot[i - 1].reads).toBeGreaterThanOrEqual(hot[i].reads);
    for (let i = 1; i < rating.length; i += 1) expect(rating[i - 1].rating).toBeGreaterThanOrEqual(rating[i].rating);
    for (let i = 1; i < fresh.length; i += 1) {
      expect(fresh[i - 1].createdAt.localeCompare(fresh[i].createdAt)).toBeGreaterThanOrEqual(0);
    }
  });

  it('选择器不修改原 state（无副作用）', () => {
    const before = initialState.posts.length;
    selectDiscoverResults(withSearch(initialState, { keyword: '周报', sort: 'rating' }));
    expect(initialState.posts.length).toBe(before);
    expect(initialState.search.keyword).toBe('');
  });
});

// ---------- 2. 收藏切换 ----------

describe('收藏切换（TOGGLE_FAVORITE）', () => {
  it('首次收藏：加入 favorites 且收藏数 +1', () => {
    const origin = findPost(initialState, 'p01');
    const next = reducer(initialState, { type: 'TOGGLE_FAVORITE', postId: 'p01' });
    expect(next.favorites).toContain('p01');
    expect(findPost(next, 'p01').favs).toBe(origin.favs + 1);
    expect(next.toast.open).toBe(true);
    expect(next.toast.severity).toBe('success');
  });

  it('再次点击：移出 favorites 且收藏数 -1（回到初值）', () => {
    const origin = findPost(initialState, 'p01');
    const once = reducer(initialState, { type: 'TOGGLE_FAVORITE', postId: 'p01' });
    const twice = reducer(once, { type: 'TOGGLE_FAVORITE', postId: 'p01' });
    expect(twice.favorites).not.toContain('p01');
    expect(findPost(twice, 'p01').favs).toBe(origin.favs);
    expect(twice.toast.severity).toBe('info');
  });

  it('只影响目标帖子，其他帖子收藏数不变', () => {
    const next = reducer(initialState, { type: 'TOGGLE_FAVORITE', postId: 'p01' });
    expect(findPost(next, 'p02').favs).toBe(findPost(initialState, 'p02').favs);
  });

  it('收藏数不会被减到负数', () => {
    const zeroFav = { ...initialState, posts: initialState.posts.map((p) => ({ ...p, favs: 0 })), favorites: ['p01'] };
    const next = reducer(zeroFav, { type: 'TOGGLE_FAVORITE', postId: 'p01' });
    expect(findPost(next, 'p01').favs).toBe(0);
  });

  it('不修改原 state（不可变更新）', () => {
    const before = findPost(initialState, 'p01').favs;
    reducer(initialState, { type: 'TOGGLE_FAVORITE', postId: 'p01' });
    expect(findPost(initialState, 'p01').favs).toBe(before);
  });
});

// ---------- 3. 评分 ----------

describe('评分（RATE_POST）', () => {
  it('首次评分：评分人数 +1，均分按加权公式更新', () => {
    const origin = findPost(initialState, 'p01'); // rating 4.8 / count 126，无历史评分
    const next = reducer(initialState, { type: 'RATE_POST', postId: 'p01', value: 5 });
    const after = findPost(next, 'p01');
    const expected = Number(((origin.rating * origin.ratingCount + 5) / (origin.ratingCount + 1)).toFixed(1));
    expect(next.ratings.p01).toBe(5);
    expect(after.ratingCount).toBe(origin.ratingCount + 1);
    expect(after.rating).toBe(expected);
  });

  it('改评已评过的内容：评分人数不变，均分替换旧分重算', () => {
    const origin = findPost(initialState, 'p02'); // MY_RATINGS.p02 = 4
    expect(initialState.ratings.p02).toBe(4);
    const next = reducer(initialState, { type: 'RATE_POST', postId: 'p02', value: 5 });
    const after = findPost(next, 'p02');
    const expected = Number(((origin.rating * origin.ratingCount - 4 + 5) / origin.ratingCount).toFixed(1));
    expect(after.ratingCount).toBe(origin.ratingCount);
    expect(after.rating).toBe(expected);
    expect(next.ratings.p02).toBe(5);
  });

  it('给零评分内容打分：均分等于该次分数', () => {
    const fresh = {
      ...initialState,
      posts: initialState.posts.map((p) => (p.id === 'p01' ? { ...p, rating: 0, ratingCount: 0 } : p)),
      ratings: {},
    };
    const next = reducer(fresh, { type: 'RATE_POST', postId: 'p01', value: 4 });
    expect(findPost(next, 'p01').rating).toBe(4);
    expect(findPost(next, 'p01').ratingCount).toBe(1);
  });

  it('评分结果保留一位小数且在 0~5 区间', () => {
    const next = reducer(initialState, { type: 'RATE_POST', postId: 'p01', value: 1 });
    const r = findPost(next, 'p01').rating;
    expect(r).toBeGreaterThanOrEqual(0);
    expect(r).toBeLessThanOrEqual(5);
    expect(Number(r.toFixed(1))).toBe(r);
  });
});

// ---------- 4. 发布：敏感词拦截 ----------

describe('发布拦截与提交（detectSensitiveWords / PUBLISH_BLOCKED / PUBLISH_POST）', () => {
  const draftPost = (title = 'QA 自动化冒烟脚本') => ({
    id: 'p-test-001',
    type: 'skill',
    title,
    category: '自动化脚本',
    author: { name: CURRENT_USER.name, dept: CURRENT_USER.dept },
    summary: '一条用于测试的演示内容',
    points: ['要点一'],
    usage: '演示用途',
    tags: ['测试'],
    reads: 0,
    favs: 0,
    rating: 0,
    ratingCount: 0,
    status: 'pending-review',
    hot: false,
    createdAt: '2026-06-21',
    acquire: { link: 'https://gitlab.internal.demo/skill-hub/test', zip: 'test.zip', guide: ['步骤一'] },
  });

  it('敏感词检测：命中词被完整返回，未命中返回空数组', () => {
    expect(detectSensitiveWords('这份文档属于内部机密，请勿外泄', SENSITIVE_WORDS).sort()).toEqual(
      ['内部机密', '外泄'].sort()
    );
    expect(detectSensitiveWords('一个正常的效率工具分享', SENSITIVE_WORDS)).toEqual([]);
    expect(detectSensitiveWords('', SENSITIVE_WORDS)).toEqual([]);
    expect(detectSensitiveWords(undefined, SENSITIVE_WORDS)).toEqual([]);
  });

  it('含敏感词 → PUBLISH_BLOCKED：不新增帖子，只弹错误提示', () => {
    const state = loggedIn();
    const hits = detectSensitiveWords('教你破解这个工具', state.sensitiveWords);
    expect(hits).toContain('破解');
    const next = reducer(state, { type: 'PUBLISH_BLOCKED', words: hits });
    expect(next.posts.length).toBe(state.posts.length);
    expect(next.toast.severity).toBe('error');
    expect(next.toast.message).toContain('破解');
  });

  it('不含敏感词 → PUBLISH_POST：新增帖子且状态为待审核', () => {
    const state = loggedIn();
    const post = draftPost();
    expect(detectSensitiveWords(`${post.title} ${post.summary}`, state.sensitiveWords)).toEqual([]);
    const next = reducer(state, { type: 'PUBLISH_POST', post });
    expect(next.posts.length).toBe(state.posts.length + 1);
    expect(next.posts[0].id).toBe('p-test-001');
    expect(next.posts[0].status).toBe('pending-review');
  });

  it('发布后写入审计日志与待审通知（v2.4 起不再有 view 字段）', () => {
    const state = loggedIn();
    const next = reducer(state, { type: 'PUBLISH_POST', post: draftPost('审计日志验证帖') });
    expect(next.auditLog.length).toBe(state.auditLog.length + 1);
    expect(next.auditLog[0].action).toBe('提交');
    expect(next.auditLog[0].target).toBe('审计日志验证帖');
    expect(next.notifications.length).toBe(state.notifications.length + 1);
    expect(next.notifications[0].unread).toBe(true);
    expect(next.notifications[0].desc).toContain('审计日志验证帖');
  });

  it('新发布的待审内容对作者本人可见，对未登录访客不可见', () => {
    const state = loggedIn();
    const next = reducer(state, { type: 'PUBLISH_POST', post: draftPost('作者可见性验证帖') });
    expect(idsOf(visiblePosts(next))).toContain('p-test-001');
    const guestView = { ...next, auth: { isLoggedIn: false, role: 'user' } };
    expect(idsOf(visiblePosts(guestView))).not.toContain('p-test-001');
  });

  it('管理员新增敏感词后，原本合规的文案会被检出', () => {
    const admin = asAdmin();
    expect(detectSensitiveWords('这是一次压力测试', admin.sensitiveWords)).toEqual([]);
    const next = reducer(admin, { type: 'ADD_SENSITIVE_WORD', word: '压力测试' });
    expect(next.sensitiveWords).toContain('压力测试');
    expect(detectSensitiveWords('这是一次压力测试', next.sensitiveWords)).toEqual(['压力测试']);
    const removed = reducer(next, { type: 'REMOVE_SENSITIVE_WORD', word: '压力测试' });
    expect(removed.sensitiveWords).not.toContain('压力测试');
  });

  it('新增空词或重复词被拒绝，词库不变', () => {
    const admin = asAdmin();
    const empty = reducer(admin, { type: 'ADD_SENSITIVE_WORD', word: '   ' });
    expect(empty.sensitiveWords.length).toBe(admin.sensitiveWords.length);
    expect(empty.toast.severity).toBe('error');
    const dup = reducer(admin, { type: 'ADD_SENSITIVE_WORD', word: SENSITIVE_WORDS[0] });
    expect(dup.sensitiveWords.length).toBe(admin.sensitiveWords.length);
    expect(dup.toast.severity).toBe('warning');
  });
});

// ---------- 5. 审核流转 ----------

describe('审核流转（MODERATE / WITHDRAW_POST / REPUBLISH_POST）', () => {
  const admin = asAdmin();

  it('approve：状态变 normal 且前台可见，审计日志记「通过」', () => {
    const next = reducer(admin, { type: 'MODERATE', postId: 'p21', action: 'approve' });
    const post = findPost(next, 'p21');
    expect(post.status).toBe('normal');
    expect(post.reviewResult).toBe('approved');
    expect(idsOf(visiblePosts(next))).toContain('p21');
    expect(next.auditLog[0].action).toBe('通过');
    expect(next.toast.severity).toBe('success');
  });

  it('reject：状态变 rejected 且前台不可见，拒绝理由被记录', () => {
    const next = reducer(admin, { type: 'MODERATE', postId: 'p21', action: 'reject', reason: '涉及未脱敏数据' });
    const post = findPost(next, 'p21');
    expect(post.status).toBe('rejected');
    expect(post.reviewResult).toBe('rejected');
    expect(post.rejectReason).toBe('涉及未脱敏数据');
    expect(idsOf(visiblePosts(next))).not.toContain('p21');
    expect(next.auditLog[0].action).toBe('拒绝');
    expect(next.auditLog[0].note).toBe('涉及未脱敏数据');
  });

  it('takedown：已通过内容被下架后前台立即不可见', () => {
    expect(idsOf(visiblePosts(admin))).toContain('p01');
    const next = reducer(admin, { type: 'MODERATE', postId: 'p01', action: 'takedown', reason: '授权风险' });
    expect(findPost(next, 'p01').status).toBe('taken-down');
    expect(idsOf(visiblePosts(next))).not.toContain('p01');
    expect(next.auditLog[0].action).toBe('下架');
  });

  it('审核只影响目标内容，其他内容状态不变', () => {
    const next = reducer(admin, { type: 'MODERATE', postId: 'p21', action: 'approve' });
    next.posts
      .filter((p) => p.id !== 'p21')
      .forEach((p) => expect(p.status).toBe(findPost(admin, p.id).status));
  });

  it('对不存在的内容或非法动作执行审核 → 报错提示且内容列表不变', () => {
    const ghost = reducer(admin, { type: 'MODERATE', postId: 'p-not-exist', action: 'approve' });
    expect(ghost.toast.severity).toBe('error');
    expect(ghost.posts).toEqual(admin.posts);
    const bad = reducer(admin, { type: 'MODERATE', postId: 'p21', action: 'explode' });
    expect(bad.toast.severity).toBe('error');
    expect(findPost(bad, 'p21').status).toBe('pending-review');
  });

  it('作者撤回 → removed 且前台不可见；重新提交 → 回到 pending-review', () => {
    const state = loggedIn();
    const withdrawn = reducer(state, { type: 'WITHDRAW_POST', postId: 'p01' });
    expect(findPost(withdrawn, 'p01').status).toBe('removed');
    expect(idsOf(visiblePosts(withdrawn))).not.toContain('p01');
    expect(withdrawn.auditLog[0].action).toBe('撤回');

    const republished = reducer(withdrawn, { type: 'REPUBLISH_POST', postId: 'p01' });
    expect(findPost(republished, 'p01').status).toBe('pending-review');
    expect(findPost(republished, 'p01').reviewResult).toBeUndefined();
    expect(republished.auditLog[0].action).toBe('重提');
  });

  it('被拒内容整改重提后重新进入待审队列，并可被再次通过', () => {
    const republished = reducer(admin, { type: 'REPUBLISH_POST', postId: 'p29' }); // p29 原为 rejected
    expect(findPost(republished, 'p29').status).toBe('pending-review');
    const approved = reducer(republished, { type: 'MODERATE', postId: 'p29', action: 'approve' });
    expect(findPost(approved, 'p29').status).toBe('normal');
    expect(idsOf(visiblePosts(approved))).toContain('p29');
  });
});

// ---------- 6.（已移除）权限门：AUTH_REQUIRED_VIEWS / resolveNavigateView / NAVIGATE 已随 react-router 迁移删除 ----------

// ---------- 7. 内容可见性规则 ----------

describe('内容可见性规则（visiblePosts）', () => {
  it('未登录：只看得到 normal 内容', () => {
    const list = visiblePosts(initialState);
    expect(list.length).toBe(POSTS.filter((p) => p.status === 'normal').length);
    list.forEach((p) => expect(p.status).toBe('normal'));
  });

  it('已登录：本人的 pending-review 内容可见（p20 作者为当前用户）', () => {
    const list = idsOf(visiblePosts(loggedIn()));
    expect(list).toContain('p20');
    expect(findPost(initialState, 'p20').author.name).toBe(CURRENT_USER.name);
  });

  it('已登录：他人的 pending-review 内容不可见（p21 / p22）', () => {
    const list = idsOf(visiblePosts(loggedIn()));
    expect(list).not.toContain('p21');
    expect(list).not.toContain('p22');
  });

  it.each([
    ['removed', 'p27'],
    ['taken-down', 'p28'],
    ['rejected', 'p30'],
  ])('%s 状态内容对任何人都不可见（含作者本人）', (status, id) => {
    expect(findPost(initialState, id).status).toBe(status);
    expect(idsOf(visiblePosts(loggedIn()))).not.toContain(id);
    expect(idsOf(visiblePosts(asAdmin()))).not.toContain(id);
    expect(idsOf(visiblePosts(initialState))).not.toContain(id);
  });

  it('可见列表随审核动作实时变化：待审 → 通过 → 全员可见', () => {
    const before = idsOf(visiblePosts(initialState));
    expect(before).not.toContain('p21');
    const approved = reducer(asAdmin(), { type: 'MODERATE', postId: 'p21', action: 'approve' });
    const guestAfter = { ...approved, auth: { isLoggedIn: false, role: 'user' } };
    expect(idsOf(visiblePosts(guestAfter))).toContain('p21');
  });
});

// ---------- 8. 其他核心交互 ----------

describe('其他核心交互（评论 / 草稿 / 通知 / 演示进度 / Toast）', () => {
  it('ADD_COMMENT 同时写入帖子评论区与「我的评价」', () => {
    const state = loggedIn();
    const before = (state.comments.p01 || []).length;
    const next = reducer(state, {
      type: 'ADD_COMMENT',
      postId: 'p01',
      postTitle: '一键批量重命名文件的 Python 脚本',
      content: '实测可用，回滚功能很关键。',
      rating: 5,
    });
    expect(next.comments.p01.length).toBe(before + 1);
    expect(next.comments.p01[0].mine).toBe(true);
    expect(next.comments.p01[0].author.name).toBe(CURRENT_USER.name);
    expect(next.reviews.length).toBe(state.reviews.length + 1);
    expect(next.reviews[0].postId).toBe('p01');
  });

  it('SAVE_DRAFT / DELETE_DRAFT 正确增删草稿', () => {
    const state = loggedIn();
    const saved = reducer(state, { type: 'SAVE_DRAFT', title: '未写完的排查手册', category: '效率工具', words: 120 });
    expect(saved.drafts.length).toBe(state.drafts.length + 1);
    expect(saved.drafts[0].title).toBe('未写完的排查手册');
    const removed = reducer(saved, { type: 'DELETE_DRAFT', draftId: saved.drafts[0].id });
    expect(removed.drafts.length).toBe(state.drafts.length);
  });

  it('通知：单条已读与全部已读', () => {
    const one = reducer(initialState, { type: 'READ_NOTIFICATION', id: 'n01' });
    expect(one.notifications.find((n) => n.id === 'n01').unread).toBe(false);
    const all = reducer(initialState, { type: 'READ_ALL_NOTIFICATIONS' });
    expect(all.notifications.every((n) => n.unread === false)).toBe(true);
  });

  it('演示进度：步骤去重累加，重置后清空', () => {
    let s = reducer(initialState, { type: 'MARK_DEMO_STEP', step: 1 });
    s = reducer(s, { type: 'MARK_DEMO_STEP', step: 1 });
    s = reducer(s, { type: 'MARK_DEMO_STEP', step: 2 });
    expect(s.demoProgress).toEqual([1, 2]);
    expect(reducer(s, { type: 'RESET_DEMO' }).demoProgress).toEqual([]);
  });

  it('Toast 打开与关闭', () => {
    const open = reducer(initialState, { type: 'SHOW_TOAST', message: '测试提示', severity: 'warning' });
    expect(open.toast).toEqual({ open: true, message: '测试提示', severity: 'warning' });
    expect(reducer(open, { type: 'CLOSE_TOAST' }).toast.open).toBe(false);
  });

  it('未知 action 原样返回 state（不抛错、不产生新引用）', () => {
    expect(reducer(initialState, { type: 'NOT_A_REAL_ACTION' })).toBe(initialState);
  });
});

// ---------- 9. v2.2 真库闭环：HYDRATE favorites + ADD_COMMENT 真实 comment ----------

describe('v2.2 真库闭环（HYDRATE favorites / ADD_COMMENT 真实 comment）', () => {
  it('HYDRATE 并入 favorites（收藏 hydrate，Q6）', () => {
    const next = reducer(initialState, { type: 'HYDRATE', payload: { favorites: ['p01', 'p02'] } });
    expect(next.favorites).toEqual(['p01', 'p02']);
    // 未传 payload 字段保留原值
    expect(next.posts).toBe(initialState.posts);
  });

  it('HYDRATE 未带 favorites 时保留原收藏态', () => {
    const seeded = { ...initialState, favorites: ['p99'] };
    const next = reducer(seeded, { type: 'HYDRATE', payload: { posts: [] } });
    expect(next.favorites).toEqual(['p99']);
  });

  it('ADD_COMMENT 支持真实 comment 覆盖本地拼装（v2.2）', () => {
    const state = loggedIn();
    const realComment = {
      id: 'c-real',
      author: { name: '真库作者', dept: '真库部门' },
      content: '真实评论',
      at: '2026-06-22 10:00',
      rating: 5,
      mine: true,
    };
    const next = reducer(state, {
      type: 'ADD_COMMENT',
      postId: 'p01',
      postTitle: '一键批量重命名文件的 Python 脚本',
      content: '真实评论',
      rating: 5,
      comment: realComment,
    });
    expect(next.comments.p01[0]).toEqual(realComment);
    expect(next.comments.p01[0].mine).toBe(true);
    expect(next.reviews[0].postId).toBe('p01');
    expect(next.reviews[0].content).toBe('真实评论');
  });
});

// ---------- 10. v2.5 打磨轮：hydrated 状态流 + DELETE_POST ----------

describe('v2.5 打磨轮（HYDRATE hydrated / DELETE_POST）', () => {
  it('initialState.hydrated 初值为 false', () => {
    expect(initialState.hydrated).toBe(false);
  });

  it('HYDRATE（含空 payload 兜底）无条件置 hydrated=true，保留未传字段', () => {
    const next = reducer(initialState, { type: 'HYDRATE', payload: {} });
    expect(next.hydrated).toBe(true);
    expect(next.posts).toBe(initialState.posts);
    const full = reducer(initialState, { type: 'HYDRATE', payload: { favorites: ['p01'] } });
    expect(full.hydrated).toBe(true);
    expect(full.favorites).toEqual(['p01']);
  });

  it('DELETE_POST 移除帖子行、清评论/评分 key、过滤收藏并写审计', () => {
    const state = loggedIn({
      favorites: ['p01', 'p02'],
      comments: { p01: [{ id: 'c1' }], p02: [{ id: 'c2' }] },
      ratings: { p01: 5, p02: 3 },
    });
    const next = reducer(state, { type: 'DELETE_POST', postId: 'p01', reason: '违规内容' });
    expect(next.posts.some((p) => p.id === 'p01')).toBe(false);
    expect(next.posts.some((p) => p.id === 'p02')).toBe(true);
    expect(next.comments.p01).toBeUndefined();
    expect(next.comments.p02).toEqual([{ id: 'c2' }]);
    expect(next.ratings.p01).toBeUndefined();
    expect(next.ratings.p02).toBe(3);
    expect(next.favorites).toEqual(['p02']);
    expect(next.auditLog[0]).toMatchObject({ action: '删除', note: '违规内容' });
    expect(next.toast).toMatchObject({ open: true, message: '已删除并清理关联数据', severity: 'success' });
  });

  it('DELETE_POST 携带 warn 时 toast 升级为 warning 并展示清理失败提示', () => {
    const next = reducer(initialState, {
      type: 'DELETE_POST',
      postId: 'p01',
      warn: '帖子已删除，但部分关联文件清理失败：网络错误',
    });
    expect(next.toast).toMatchObject({
      open: true,
      severity: 'warning',
      message: '帖子已删除，但部分关联文件清理失败：网络错误',
    });
  });
});

// ---------- 11. v2.6 REQ-V26-01：SET_ROLE ----------

describe('v2.6 SET_ROLE（REQ-V26-01）', () => {
  it('离线演示态 SET_ROLE 能切换 auth.role', () => {
    const next = reducer(initialState, { type: 'SET_ROLE', role: 'admin' });
    expect(next.auth.role).toBe('admin');
  });

  it('SET_ROLE 从 admin 切回 user', () => {
    const asAdminState = { ...initialState, auth: { isLoggedIn: true, role: 'admin' } };
    const next = reducer(asAdminState, { type: 'SET_ROLE', role: 'user' });
    expect(next.auth.role).toBe('user');
  });

  it('SET_ROLE 不改变 isLoggedIn', () => {
    const next = reducer(initialState, { type: 'SET_ROLE', role: 'admin' });
    expect(next.auth.isLoggedIn).toBe(initialState.auth.isLoggedIn);
  });

  it('SET_ROLE 不影响 posts', () => {
    const next = reducer(initialState, { type: 'SET_ROLE', role: 'admin' });
    expect(next.posts).toBe(initialState.posts);
  });

  it('不可变更新（返回新引用）', () => {
    const next = reducer(initialState, { type: 'SET_ROLE', role: 'admin' });
    expect(next).not.toBe(initialState);
    expect(next.auth).not.toBe(initialState.auth);
  });
});
