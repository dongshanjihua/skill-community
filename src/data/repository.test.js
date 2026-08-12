/**
 * 数据访问层（repository）冒烟测试
 * ------------------------------------------------------------
 * 测试环境下 import.meta.env.VITE_SUPABASE_URL 未配置
 * → isSupabaseConfigured === false
 * → 所有读函数直接回落 seed，返回与 seed 完全相同字段形状的数据。
 *
 * 本文件只验证「未接入后端」时的兜底行为（第 4 步的核心目标：
 * 不管后端是否就绪，前端都能拿到与 seed 同形状的数据、不白屏、单测可过）。
 */
import { describe, it, expect, vi } from 'vitest';

// 强制「未接入后端」状态：vitest 会加载项目根 .env，若本机已配置 Supabase，
// 会导致 isSupabaseConfigured=true 而真的去连真库（拿空数据 → 用例误失败）。
// mock 后本文件只验证 seed 兜底行为，与 .env 是否存在完全解耦。
vi.mock('../lib/supabaseClient.js', () => ({
  isSupabaseConfigured: false,
  supabase: null,
}));

import {
  fetchPosts,
  fetchAllComments,
  fetchRatings,
  fetchDrafts,
  fetchReviews,
  fetchNotifications,
  fetchAuditLog,
  fetchSensitiveWords,
  moderatePost,
  addComment,
  ratePost,
  toggleFavorite,
  saveDraft,
  deleteDraft,
  markNotificationRead,
  markAllNotificationsRead,
  fetchFavorites,
  withdrawPost,
  republishPost,
  addSensitiveWord,
  removeSensitiveWord,
  recordView,
  deletePost,
  pathFromPublicUrl,
  removeUploadedFiles,
} from './repository.js';
import {
  POSTS,
  COMMENTS,
  DRAFTS,
  MY_REVIEWS,
  MY_RATINGS,
  AUDIT_LOG,
  NOTIFICATIONS,
} from './seed.js';
import { SENSITIVE_WORDS } from './constants.js';

describe('repository 读函数（未接入后端时回落 seed）', () => {
  it('fetchPosts 返回数组，长度与 seed.POSTS 一致，首项具备 id/title/category/author{name,dept}', async () => {
    const posts = await fetchPosts();
    expect(Array.isArray(posts)).toBe(true);
    expect(posts.length).toBe(POSTS.length);
    const first = posts[0];
    expect(first).toMatchObject({
      id: expect.any(String),
      title: expect.any(String),
      category: expect.any(String),
      author: { name: expect.any(String), dept: expect.any(String) },
    });
  });

  it('fetchAllComments 返回对象（key=postId）且与 seed.COMMENTS 同 key', async () => {
    const comments = await fetchAllComments();
    expect(comments).toBeTypeOf('object');
    expect(Array.isArray(comments)).toBe(false);
    expect(Object.keys(comments).sort()).toEqual(Object.keys(COMMENTS).sort());
  });

  it('fetchRatings 返回对象（postId → 星级）且与 seed.MY_RATINGS 一致', async () => {
    const ratings = await fetchRatings();
    expect(ratings).toBeTypeOf('object');
    expect(Array.isArray(ratings)).toBe(false);
    expect(ratings).toEqual(MY_RATINGS);
  });

  it('fetchDrafts 返回非空数组且与 seed.DRAFTS 一致', async () => {
    const drafts = await fetchDrafts();
    expect(Array.isArray(drafts)).toBe(true);
    expect(drafts.length).toBeGreaterThan(0);
    expect(drafts.length).toBe(DRAFTS.length);
  });

  it('fetchReviews 返回非空数组且与 seed.MY_REVIEWS 一致', async () => {
    const reviews = await fetchReviews();
    expect(Array.isArray(reviews)).toBe(true);
    expect(reviews.length).toBeGreaterThan(0);
    expect(reviews.length).toBe(MY_REVIEWS.length);
  });

  it('fetchNotifications 返回非空数组且与 seed.NOTIFICATIONS 一致', async () => {
    const notifications = await fetchNotifications();
    expect(Array.isArray(notifications)).toBe(true);
    expect(notifications.length).toBeGreaterThan(0);
    expect(notifications.length).toBe(NOTIFICATIONS.length);
  });

  it('fetchAuditLog 返回非空数组且与 seed.AUDIT_LOG 一致', async () => {
    const auditLog = await fetchAuditLog();
    expect(Array.isArray(auditLog)).toBe(true);
    expect(auditLog.length).toBeGreaterThan(0);
    expect(auditLog.length).toBe(AUDIT_LOG.length);
  });

  it('fetchSensitiveWords 返回非空数组且与 constants.SENSITIVE_WORDS 一致', async () => {
    const words = await fetchSensitiveWords();
    expect(Array.isArray(words)).toBe(true);
    expect(words.length).toBeGreaterThan(0);
    expect(words).toEqual(SENSITIVE_WORDS);
  });
});

// ---------- v2.1：media / acquire.file 契约 ----------

describe('repository media / acquire.file 契约（v2.1，seed 兜底）', () => {
  it('fetchPosts 返回的每个帖子都带 media 数组（缺省为空数组）', async () => {
    const posts = await fetchPosts();
    posts.forEach((p) => {
      expect(Array.isArray(p.media)).toBe(true);
    });
  });

  it('无媒体帖子的 media 为空数组', async () => {
    const posts = await fetchPosts();
    const p02 = posts.find((p) => p.id === 'p02');
    expect(p02.media).toEqual([]);
  });

  it('示例帖子 p01 的 media 首项为 video，具备 url/name/size/mime/type', async () => {
    const posts = await fetchPosts();
    const p01 = posts.find((p) => p.id === 'p01');
    expect(p01.media[0]).toMatchObject({
      type: 'video',
      url: expect.any(String),
      name: expect.any(String),
      size: expect.any(Number),
      mime: expect.any(String),
    });
  });

  it('示例帖子 p04 的 media 首项为 image（供卡片缩略图）', async () => {
    const posts = await fetchPosts();
    const p04 = posts.find((p) => p.id === 'p04');
    expect(p04.media[0].type).toBe('image');
    expect(p04.media[0].url).toBeTypeOf('string');
  });

  it('示例帖子 p16 的 media 含 image 与 live，且 acquire.file 完整透传', async () => {
    const posts = await fetchPosts();
    const p16 = posts.find((p) => p.id === 'p16');
    const types = p16.media.map((m) => m.type);
    expect(types).toContain('image');
    expect(types).toContain('live');
    expect(p16.acquire.file).toMatchObject({
      url: expect.any(String),
      name: expect.any(String),
      size: expect.any(Number),
      mime: expect.any(String),
    });
  });
});

// ---------- v2.2：写函数统一契约（未接入后端时优雅降级 {ok:false, error}） ----------

describe('repository 写函数契约（v2.2，未接入后端时优雅降级）', () => {
  const writeCases = [
    ['moderatePost', () => moderatePost('p1', 'approve')],
    ['addComment', () => addComment('p1', { name: '作者', dept: '部门' }, '内容')],
    ['ratePost', () => ratePost('p1', 'u1', 5)],
    ['toggleFavorite', () => toggleFavorite('p1', 'u1')],
    ['saveDraft', () => saveDraft({ title: '草稿' })],
    ['deleteDraft', () => deleteDraft('d1')],
    ['markNotificationRead', () => markNotificationRead('n1')],
    ['markAllNotificationsRead', () => markAllNotificationsRead()],
    ['withdrawPost', () => withdrawPost('p1')],
    ['republishPost', () => republishPost('p1')],
    ['addSensitiveWord', () => addSensitiveWord('内部机密')],
    ['removeSensitiveWord', () => removeSensitiveWord('内部机密')],
    ['recordView', () => recordView('p1')],
    ['deletePost', () => deletePost('p1', '违规内容')],
  ];

  it.each(writeCases)('%s 返回 {ok:false, error} 且不抛错', async (_name, fn) => {
    const res = await fn();
    expect(res.ok).toBe(false);
    expect(res.error).toBeTypeOf('string');
  });

  it('fetchFavorites 未接入时返回空数组', async () => {
    const list = await fetchFavorites('u1');
    expect(list).toEqual([]);
  });
});

// ---------- v2.5：deletePost 契约 + storage 路径反解 ----------

describe('repository deletePost / pathFromPublicUrl（v2.5 REQ-V25-07）', () => {
  it('pathFromPublicUrl 从 publicUrl 反解 storage 相对路径', () => {
    expect(
      pathFromPublicUrl('https://abc.supabase.co/storage/v1/object/public/skillhub/media/a.png')
    ).toBe('media/a.png');
    expect(
      pathFromPublicUrl('https://abc.supabase.co/storage/v1/object/public/skillhub/files/b.zip')
    ).toBe('files/b.zip');
  });

  it('pathFromPublicUrl 对相对路径原样返回，对无法识别的 URL 返回空串', () => {
    expect(pathFromPublicUrl('media/a.png')).toBe('media/a.png');
    expect(pathFromPublicUrl('files/b.zip')).toBe('files/b.zip');
    expect(pathFromPublicUrl('https://example.com/random.png')).toBe('');
    expect(pathFromPublicUrl('')).toBe('');
  });

  it('removeUploadedFiles 过滤掉无法反解的假 URL（seed 假 URL 天然被滤）', async () => {
    const res = await removeUploadedFiles([
      'https://example.com/fake.png', // 无法反解 → 过滤
      '',                             // 空串 → 过滤
      'media/real.png',               // 相对路径 → 保留（未接入后端时直接 ok）
    ]);
    expect(res.ok).toBe(true);
  });
});
