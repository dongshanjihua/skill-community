/**
 * 首页统计纯函数单元测试（REQ-P1-01：首页数据真实）
 * 覆盖 selectors.js 新增的 selectNormalPosts / selectParticipatingDeptCount /
 * selectTopPosts / selectRecommendedPosts / selectFeaturedPosts / selectLatestPosts /
 * publishTypeToPostType。全部为纯函数，基于 seed 数据，无 React / 路由依赖。
 */
import { describe, it, expect } from 'vitest';
import { initialState } from './reducer.js';
import {
  hotScore,
  selectNormalPosts,
  selectParticipatingDeptCount,
  selectTopPosts,
  selectRecommendedPosts,
  selectFeaturedPosts,
  selectLatestPosts,
  publishTypeToPostType,
} from './selectors.js';

const idsOf = (list) => list.map((p) => p.id);

describe('首页统计纯函数（selectors）', () => {
  it('selectNormalPosts 只返回 status=normal 的帖子', () => {
    const list = selectNormalPosts(initialState);
    expect(list.length).toBeGreaterThan(0);
    list.forEach((p) => expect(p.status).toBe('normal'));
    // seed 中 p20~p22 为待审、p24/p25/p28 为已下架，均不应出现
    expect(idsOf(list)).not.toContain('p20');
    expect(idsOf(list)).not.toContain('p24');
  });

  it('selectParticipatingDeptCount 统计 normal 帖子的作者去重部门数', () => {
    const count = selectParticipatingDeptCount(initialState);
    expect(count).toBe(10); // seed 正常帖子作者覆盖 10 个部门
    // 部门为空 / 非 normal 帖子不影响统计
    const emptyDeptState = {
      ...initialState,
      posts: [{ id: 'x', status: 'normal', author: { dept: '' } }],
    };
    expect(selectParticipatingDeptCount(emptyDeptState)).toBe(0);
    const noNormalState = { ...initialState, posts: [{ id: 'x', status: 'pending-review', author: { dept: '科技部' } }] };
    expect(selectParticipatingDeptCount(noNormalState)).toBe(0);
  });

  it('selectTopPosts 按 hotScore 降序取前 limit，且包含 rank/postId/title/metric/metricLabel', () => {
    const top = selectTopPosts(initialState, 3);
    expect(top).toHaveLength(3);
    expect(top[0].postId).toBe('p04'); // hotScore = favs + reads + ratingCount = 902+6890+271 最大
    top.forEach((item, i) => {
      expect(item.rank).toBe(i + 1);
      expect(item.postId).toBeTypeOf('string');
      expect(item.title).toBeTypeOf('string');
      expect(item.metric).toBeTypeOf('number');
      expect(item.metricLabel).toBe('收藏');
    });
    for (let i = 1; i < top.length; i += 1) {
      expect(top[i - 1].metric).toBeGreaterThanOrEqual(top[i].metric);
    }
    // 空数据返回空数组（组件渲染 EmptyState）
    expect(selectTopPosts({ ...initialState, posts: [] }, 10)).toEqual([]);
  });

  it('selectRecommendedPosts 与 Top10 不重复、按分类多样性取前 limit', () => {
    const topIds = new Set(selectTopPosts(initialState, 10).map((item) => item.postId));
    const rec = selectRecommendedPosts(initialState, 3);
    expect(rec).toHaveLength(3);
    rec.forEach((item) => {
      expect(topIds.has(item.postId)).toBe(false);
      expect(item.id).toBe(`rec-${item.postId}`);
      expect(item.title).toBeTypeOf('string');
      expect(item.subtitle).toContain('·');
    });
    // 热度降序
    const pool = selectNormalPosts(initialState).filter((p) => !topIds.has(p.id));
    const best = new Map();
    for (const p of pool) {
      if (!best.has(p.category) || hotScore(p) > hotScore(best.get(p.category))) best.set(p.category, p);
    }
    const expectedIds = Array.from(best.values())
      .sort((a, b) => hotScore(b) - hotScore(a))
      .slice(0, 3)
      .map((p) => p.id);
    expect(rec.map((item) => item.postId)).toEqual(expectedIds);
  });

  it('selectFeaturedPosts 不依赖 hot 字段，按 hotScore 取 normal Top3', () => {
    const featured = selectFeaturedPosts(initialState, 3);
    expect(featured).toHaveLength(3);
    // seed 中 hot=true 的帖子未必进精选：精选只看 hotScore，且全部来自 normal
    featured.forEach((p) => expect(p.status).toBe('normal'));
    for (let i = 1; i < featured.length; i += 1) {
      expect(hotScore(featured[i - 1])).toBeGreaterThanOrEqual(hotScore(featured[i]));
    }
    expect(selectFeaturedPosts({ ...initialState, posts: [] }, 3)).toEqual([]);
  });

  it('selectLatestPosts 按 createdAt 倒序取前 limit', () => {
    const latest = selectLatestPosts(initialState, 3);
    expect(latest).toHaveLength(3);
    expect(idsOf(latest)).toEqual(['p26', 'p19', 'p18']);
    for (let i = 1; i < latest.length; i += 1) {
      expect(latest[i - 1].createdAt.localeCompare(latest[i].createdAt)).toBeGreaterThanOrEqual(0);
    }
  });

  it('publishTypeToPostType：share / author-maintained → skill，experience-only → experience', () => {
    expect(publishTypeToPostType('share')).toBe('skill');
    expect(publishTypeToPostType('author-maintained')).toBe('skill');
    expect(publishTypeToPostType('experience-only')).toBe('experience');
  });

  it('v2.1：normal 帖子透传 media 数组，media 不参与 hotScore 排序', () => {
    const list = selectNormalPosts(initialState);
    list.forEach((p) => expect(Array.isArray(p.media)).toBe(true));
    const p01 = list.find((p) => p.id === 'p01');
    expect(p01.media[0].type).toBe('video');
    // hotScore 只统计 favs + reads + ratingCount，media 不影响排序
    expect(hotScore(p01)).toBe(p01.favs + p01.reads + p01.ratingCount);
    const featured = selectFeaturedPosts(initialState, 5);
    featured.forEach((p) => expect(Array.isArray(p.media)).toBe(true));
  });
});
