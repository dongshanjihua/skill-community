/**
 * repository 写函数成功路径单元测试（v2.2 真库闭环）
 * ------------------------------------------------------------
 * 用 vi.hoisted 构造假 supabase 客户端（isSupabaseConfigured=true），
 * 覆盖 moderatePost / addComment / ratePost / toggleFavorite / saveDraft /
 * deleteDraft / markNotificationRead(s) / fetchFavorites / withdrawPost / republishPost
 * 的成功路径与返回契约。不触碰 repository.test.js 的既有 mock。
 */
import { describe, it, expect, vi } from 'vitest';

const { fakeSupabase, fakeConfig, fakeLog } = vi.hoisted(() => {
  const fakeConfig = {
    favoriteExists: false,
    sensitiveExists: false,
    postRow: { id: 'p1', author_id: 'u-2', title: '示例帖', status: 'pending-review' },
  };
  const fakeLog = [];

  /** 按表 + 操作返回预设数据；未覆盖的分支返回 error 以便快速发现漏配 */
  function resolve(table, ops) {
    fakeLog.push({ table, ops });
    if (table === 'posts') {
      if (ops.single && ops.update) {
        return { data: { ...fakeConfig.postRow, ...ops.update, id: fakeConfig.postRow.id }, error: null };
      }
      if (ops.single) return { data: fakeConfig.postRow, error: null };
    }
    if (table === 'comments' && ops.single && ops.insert) {
      return {
        data: {
          id: 'c-new',
          post_id: ops.insert.post_id,
          user_id: ops.insert.user_id,
          author_name: ops.insert.author_name,
          author_dept: ops.insert.author_dept,
          content: ops.insert.content,
          at: ops.insert.at,
          rating: ops.insert.rating,
        },
        error: null,
      };
    }
    if (table === 'audit_logs' && ops.insert) return { error: null };
    if (table === 'notifications' && (ops.insert || ops.update)) return { error: null };
    if (table === 'favorites') {
      if (ops.maybeSingle) return { data: fakeConfig.favoriteExists ? { id: 'f1' } : null, error: null };
      if (ops.delete || ops.insert) return { error: null };
      if (ops.select && ops.select[0] === 'post_id' && !ops.single && !ops.maybeSingle) {
        return { data: [{ post_id: 'p01' }, { post_id: 'p02' }], error: null };
      }
    }
    if (table === 'drafts') {
      if (ops.single && ops.insert) {
        return {
          data: {
            id: 'd-new',
            title: ops.insert.title,
            category: ops.insert.category,
            type: ops.insert.type,
            updated_at: ops.insert.updated_at,
            words: ops.insert.words,
          },
          error: null,
        };
      }
      if (ops.delete) return { error: null };
    }
    if (table === 'ratings' && ops.upsert) return { error: null };
    if (table === 'sensitive_words') {
      if (ops.single && ops.insert) {
        if (fakeConfig.sensitiveExists) {
          return { data: null, error: { message: 'duplicate key value violates unique constraint "sensitive_words_word_key"' } };
        }
        return { data: { word: ops.insert.word }, error: null };
      }
      if (ops.delete) return { error: null };
    }
    if (table === 'rpc' && (ops.rpc === 'withdraw_post' || ops.rpc === 'republish_post' || ops.rpc === 'record_view')) {
      return { error: null };
    }
    return { data: null, error: new Error(`unhandled: ${table} ${JSON.stringify(ops)}`) };
  }

  function buildChain(table) {
    const state = { table };
    const chainable = {
      select(...cols) { state.select = cols; return chainable; },
      eq(col, val) { (state.eqs ||= []).push([col, val]); return chainable; },
      or(expr) { state.or = expr; return chainable; },
      insert(payload) { state.insert = payload; return chainable; },
      update(payload) { state.update = payload; return chainable; },
      delete() { state.delete = true; return chainable; },
      upsert(payload) { state.upsert = payload; return chainable; },
      single() { return Promise.resolve(resolve(table, { ...state, single: true })); },
      maybeSingle() { return Promise.resolve(resolve(table, { ...state, maybeSingle: true })); },
      then(onFulfilled, onRejected) {
        return Promise.resolve(resolve(table, state)).then(onFulfilled, onRejected);
      },
    };
    return chainable;
  }

  const fakeSupabase = {
    from: (table) => buildChain(table),
    rpc: (name, args) => Promise.resolve(resolve('rpc', { rpc: name, args })),
    auth: { getUser: async () => ({ data: { user: { id: 'u-1' } }, error: null }) },
    storage: {
      from: () => ({
        upload: async () => ({ error: null }),
        getPublicUrl: () => ({ data: { publicUrl: 'https://storage.demo/x' } }),
      }),
    },
  };

  return { fakeSupabase, fakeConfig, fakeLog };
});

vi.mock('../lib/supabaseClient.js', () => ({
  isSupabaseConfigured: true,
  supabase: fakeSupabase,
}));

import {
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
} from './repository.js';

describe('repository 写函数成功路径（v2.2，假 supabase）', () => {
  it('moderatePost approve：ok:true 且返回更新后 post（status=normal）', async () => {
    const res = await moderatePost('p1', 'approve');
    expect(res.ok).toBe(true);
    expect(res.post.status).toBe('normal');
    expect(res.post.reviewResult).toBe('approved');
    expect(res.warn).toBeUndefined();
  });

  it('moderatePost reject：ok:true 且携带拒绝理由', async () => {
    const res = await moderatePost('p1', 'reject', '不合规');
    expect(res.ok).toBe(true);
    expect(res.post.status).toBe('rejected');
    expect(res.post.rejectReason).toBe('不合规');
  });

  it('addComment：ok:true 且返回真实 comment（mine=true 由 user_id 派生）', async () => {
    const res = await addComment('p1', { name: '张三', dept: '科技部' }, '内容', 5);
    expect(res.ok).toBe(true);
    expect(res.comment).toMatchObject({
      id: 'c-new',
      content: '内容',
      rating: 5,
      mine: true,
    });
  });

  it('ratePost：upsert 成功返回 ok:true', async () => {
    const res = await ratePost('p1', 'u1', 5);
    expect(res).toEqual({ ok: true });
  });

  it('toggleFavorite：不存在时 insert 返回 action=added', async () => {
    fakeConfig.favoriteExists = false;
    const res = await toggleFavorite('p1', 'u1');
    expect(res.ok).toBe(true);
    expect(res.action).toBe('added');
  });

  it('toggleFavorite：已存在时 delete 返回 action=removed', async () => {
    fakeConfig.favoriteExists = true;
    const res = await toggleFavorite('p1', 'u1');
    expect(res.ok).toBe(true);
    expect(res.action).toBe('removed');
  });

  it('saveDraft：去离线 id 由 DB 生成，返回真实 draft', async () => {
    const res = await saveDraft({ title: '未命名草稿', category: '效率工具', type: 'skill', words: 42 });
    expect(res.ok).toBe(true);
    expect(res.draft).toMatchObject({ id: 'd-new', title: '未命名草稿', category: '效率工具', type: 'skill', words: 42 });
  });

  it('deleteDraft / markNotificationRead / markAllNotificationsRead 成功返回 ok:true', async () => {
    expect(await deleteDraft('d1')).toEqual({ ok: true });
    expect(await markNotificationRead('n1')).toEqual({ ok: true });
    expect(await markAllNotificationsRead()).toEqual({ ok: true });
  });

  it('fetchFavorites 返回当前用户收藏的 post_id 数组', async () => {
    const list = await fetchFavorites('u1');
    expect(list).toEqual(['p01', 'p02']);
  });

  it('withdrawPost / republishPost 封装 RPC 成功返回 ok:true', async () => {
    expect(await withdrawPost('p1')).toEqual({ ok: true });
    expect(await republishPost('p1')).toEqual({ ok: true });
  });

  it('addSensitiveWord：INSERT sensitive_words + 审计，返回 ok:true', async () => {
    fakeConfig.sensitiveExists = false;
    const res = await addSensitiveWord('内部机密');
    expect(res.ok).toBe(true);
    const logs = fakeLog.filter((l) => l.table === 'sensitive_words' && l.ops.insert);
    expect(logs.length).toBeGreaterThan(0);
    expect(logs[0].ops.insert.word).toBe('内部机密');
  });

  it('addSensitiveWord：unique 冲突转友好错误「已在词库中」', async () => {
    fakeConfig.sensitiveExists = true;
    const res = await addSensitiveWord('内部机密');
    expect(res.ok).toBe(false);
    expect(res.error).toContain('已在词库中');
  });

  it('removeSensitiveWord：DELETE sensitive_words + 审计，返回 ok:true', async () => {
    const res = await removeSensitiveWord('内部机密');
    expect(res.ok).toBe(true);
    const logs = fakeLog.filter((l) => l.table === 'sensitive_words' && l.ops.delete);
    expect(logs.length).toBeGreaterThan(0);
  });

  it('recordView：调用 record_view RPC（p_post_id）返回 ok:true', async () => {
    fakeLog.length = 0;
    const res = await recordView('p1');
    expect(res.ok).toBe(true);
    const rpcLog = fakeLog.find((l) => l.table === 'rpc' && l.ops.rpc === 'record_view');
    expect(rpcLog).toBeTruthy();
    expect(rpcLog.ops.args).toEqual({ p_post_id: 'p1' });
  });
});
