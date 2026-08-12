/**
 * 数据访问层（repository）—— 前端与后端之间的唯一数据出入口。
 * ------------------------------------------------------------
 * 设计目标：
 *   1. 组件 / reducer 永远只消费「与 seed 完全相同字段形状」的数据，不感知数据来源。
 *   2. 后端（Supabase）未接入时（isSupabaseConfigured === false），直接返回 seed 数组，
 *      保证首屏同步渲染、单测通过、演示态页面完整可见、不白屏。
 *   3. 后端接入后（isSupabaseConfigured === true），优先从 Supabase 拉取并映射成同样的
 *      字段形状；任何查询失败都用 try/catch 兜底回落 seed，绝不抛错导致页面崩溃。
 *
 * 所有 Supabase 调用都从 supabaseClient.js 导入 `supabase` 实例，不在此处自行 createClient。
 */
import { supabase, isSupabaseConfigured, SUPABASE_URL } from '../lib/supabaseClient.js';
import {
  POSTS,
  COMMENTS,
  DRAFTS,
  MY_REVIEWS,
  MY_RATINGS,
  AUDIT_LOG,
  NOTIFICATIONS,
  CURRENT_USER,
  HOME_TOP10,
  HOME_RECOMMENDED,
} from './seed.js';
import { SENSITIVE_WORDS, STORAGE_BUCKET, STORAGE_PATHS } from './constants.js';

/* ------------------------------------------------------------------
 * 行 → 组件字段 映射器（snake_case 列 → 原组件字段名）
 * ------------------------------------------------------------------ */

/**
 * 将 posts 表中的一行映射成与 seed POSTS 完全相同的字段形状。
 * @param {Object} row Supabase `posts` 行
 * @returns {Object} 组件使用的 post 对象
 */
function mapPost(row) {
  return {
    id: row.id,
    type: row.type,
    title: row.title,
    category: row.category,
    author: { name: row.author_name, dept: row.author_dept },
    summary: row.summary ?? '',
    points: Array.isArray(row.points) ? row.points : [],
    usage: row.usage ?? '',
    tags: Array.isArray(row.tags) ? row.tags : [],
    reads: Number(row.reads ?? 0),
    favs: Number(row.favs ?? 0),
    rating: Number(row.rating ?? 0),
    ratingCount: Number(row.rating_count ?? 0),
    status: row.status,
    hot: Boolean(row.hot),
    createdAt: row.created_at ?? '',
    reviewResult: row.review_result ?? undefined,
    // v2.1：媒体数组（图片/视频/Live），缺省空数组；acquire 整体透传（含可选 file）
    media: Array.isArray(row.media) ? row.media : [],
    acquire: row.acquire ?? { link: '', zip: '', guide: [] },
    ...(row.reject_reason ? { rejectReason: row.reject_reason } : {}),
  };
}

/**
 * 将 comments 表中的一行映射成与 seed COMMENTS[p01][i] 相同的字段形状。
 * @param {Object} row Supabase `comments` 行
 * @returns {Object} 组件使用的 comment 对象
 */
function mapComment(row, currentUserId) {
  return {
    id: row.id,
    author: { name: row.author_name, dept: row.author_dept },
    content: row.content ?? '',
    at: row.at ?? '',
    rating: Number(row.rating ?? 0),
    // mine 不能持久化存储（表里没有这一列），改为读取时按当前登录用户派生：
    // 评论的 user_id === 当前登录用户 id 时，才标记为「我的评论」。
    mine: Boolean(currentUserId && row.user_id === currentUserId),
  };
}

/**
 * 将 drafts 表中的一行映射成与 seed DRAFTS[i] 相同的字段形状。
 * @param {Object} row Supabase `drafts` 行
 * @returns {Object} 组件使用的 draft 对象
 */
function mapDraft(row) {
  return {
    id: row.id,
    title: row.title ?? '',
    category: row.category,
    type: row.type,
    updatedAt: row.updated_at ?? '',
    words: Number(row.words ?? 0),
  };
}

/**
 * 将 reviews 表中的一行映射成与 seed MY_REVIEWS[i] 相同的字段形状。
 * @param {Object} row Supabase `reviews` 行
 * @returns {Object} 组件使用的 review 对象
 */
function mapReview(row) {
  return {
    id: row.id,
    postId: row.post_id,
    postTitle: row.post_title ?? '',
    content: row.content ?? '',
    at: row.at ?? '',
    rating: Number(row.rating ?? 0),
  };
}

/* ------------------------------------------------------------------
 * 读函数（组件字段形状 = seed 形状）
 * ------------------------------------------------------------------ */

/**
 * 拉取全部帖子。
 * @returns {Promise<Array>} POSTS 形状数组
 */
export async function fetchPosts() {
  if (!isSupabaseConfigured || !supabase) return POSTS;
  try {
    const { data, error } = await supabase.from('posts').select('*');
    if (error) throw error;
    return ((data || []).map(mapPost));
  } catch (e) {
    console.warn('[repository] fetchPosts 回落 seed：', e?.message || e);
    return POSTS;
  }
}

/**
 * 拉取某帖子的评论数组。
 * @param {string} postId 帖子 id
 * @returns {Promise<Array>} 该 post 的评论数组（state.comments 是 key=postId 的对象）
 */
export async function fetchComments(postId) {
  if (!isSupabaseConfigured || !supabase) return COMMENTS[postId] || [];
  try {
    const { data: authData } = await supabase.auth.getUser();
    const userId = authData?.user?.id;
    const { data, error } = await supabase.from('comments').select('*').eq('post_id', postId);
    if (error) throw error;
    return (data || []).map((row) => mapComment(row, userId));
  } catch (e) {
    console.warn('[repository] fetchComments 回落 seed：', e?.message || e);
    return COMMENTS[postId] || [];
  }
}

/**
 * 一次性拉取所有评论，按 postId 归位成 { postId: [...] } 对象。
 * 供 AppContext 在挂载时整体 hydrate 进 state.comments（与 seed 形状完全一致）。
 * @returns {Promise<Object>} key=postId → 评论数组
 */
export async function fetchAllComments() {
  if (!isSupabaseConfigured || !supabase) return COMMENTS;
  try {
    const { data: authData } = await supabase.auth.getUser();
    const userId = authData?.user?.id;
    const { data, error } = await supabase.from('comments').select('*');
    if (error) throw error;
    const map = {};
    for (const row of data || []) {
      const pid = row.post_id;
      if (!map[pid]) map[pid] = [];
      map[pid].push(mapComment(row, userId));
    }
    return map;
  } catch (e) {
    console.warn('[repository] fetchAllComments 回落 seed：', e?.message || e);
    return COMMENTS;
  }
}

/**
 * 拉取我的草稿。
 * @returns {Promise<Array>} DRAFTS 形状数组
 */
export async function fetchDrafts() {
  if (!isSupabaseConfigured || !supabase) return DRAFTS;
  try {
    const { data, error } = await supabase.from('drafts').select('*');
    if (error) throw error;
    return (data || []).map(mapDraft);
  } catch (e) {
    console.warn('[repository] fetchDrafts 回落 seed：', e?.message || e);
    return DRAFTS;
  }
}

/**
 * 拉取我写过的评价。
 * @returns {Promise<Array>} MY_REVIEWS 形状数组
 */
export async function fetchReviews() {
  if (!isSupabaseConfigured || !supabase) return MY_REVIEWS;
  try {
    const { data, error } = await supabase.from('reviews').select('*');
    if (error) throw error;
    return (data || []).map(mapReview);
  } catch (e) {
    console.warn('[repository] fetchReviews 回落 seed：', e?.message || e);
    return MY_REVIEWS;
  }
}

/**
 * 拉取我的评分记录（key=postId → 星级）。
 * 优先按当前登录用户过滤；未取到用户时不加 user_id 过滤（best-effort），失败时回落 seed。
 * @returns {Promise<Object>} postId → rating 值
 */
export async function fetchRatings() {
  if (!isSupabaseConfigured || !supabase) return MY_RATINGS;
  try {
    const { data: authData } = await supabase.auth.getUser();
    const userId = authData?.user?.id;
    let query = supabase.from('ratings').select('post_id, value');
    if (userId) query = query.eq('user_id', userId);
    const { data, error } = await query;
    if (error) throw error;
    const obj = {};
    for (const r of data || []) obj[r.post_id] = r.value;
    return obj;
  } catch (e) {
    console.warn('[repository] fetchRatings 回落 seed：', e?.message || e);
    return MY_RATINGS;
  }
}

/**
 * 拉取通知列表。
 * @returns {Promise<Array>} NOTIFICATIONS 形状数组
 */
export async function fetchNotifications() {
  if (!isSupabaseConfigured || !supabase) return NOTIFICATIONS;
  try {
    const { data, error } = await supabase.from('notifications').select('*');
    if (error) throw error;
    return (data || []).map((row) => ({
      id: row.id,
      at: row.at ?? '',
      type: row.type,
      title: row.title ?? '',
      desc: row.description ?? '',
      unread: Boolean(row.unread),
      relatedPostId: row.related_post_id ?? null,
    }));
  } catch (e) {
    console.warn('[repository] fetchNotifications 回落 seed：', e?.message || e);
    return NOTIFICATIONS;
  }
}

/**
 * 拉取审计日志。
 * @returns {Promise<Array>} AUDIT_LOG 形状数组
 */
export async function fetchAuditLog() {
  if (!isSupabaseConfigured || !supabase) return AUDIT_LOG;
  try {
    const { data, error } = await supabase.from('audit_log').select('*');
    if (error) throw error;
    return (data || []).map((row) => ({
      id: row.id,
      at: row.at ?? '',
      actor: row.actor ?? '',
      action: row.action ?? '',
      target: row.target ?? '',
      note: row.note ?? '',
    }));
  } catch (e) {
    console.warn('[repository] fetchAuditLog 回落 seed：', e?.message || e);
    return AUDIT_LOG;
  }
}

/**
 * 拉取敏感词库。
 * @returns {Promise<Array<string>>} 敏感词字符串数组
 */
export async function fetchSensitiveWords() {
  if (!isSupabaseConfigured || !supabase) return SENSITIVE_WORDS;
  try {
    const { data, error } = await supabase.from('sensitive_words').select('word');
    if (error) throw error;
    return (data || []).map((row) => row.word);
  } catch (e) {
    console.warn('[repository] fetchSensitiveWords 回落 seed：', e?.message || e);
    return SENSITIVE_WORDS;
  }
}

/* ------------------------------------------------------------------
 * 写函数（best-effort；未配置时为 no-op，任何失败吞错不阻塞 UI）
 * 这些函数供后续把交互真正落到后端时复用，本次重构不强制接入调用方。
 * ------------------------------------------------------------------ */

/**
 * 创建帖子。
 * @param {Object} post 与 POSTS 形状一致的帖子对象
 */
export async function createPost(post) {
  if (!isSupabaseConfigured || !supabase || !post) {
    return { ok: false, error: '后端未接入或参数缺失' };
  }
  try {
    // 只写入客户端可信字段；id / created_at 由数据库生成，
    // 作者快照与统计字段由 guard_post_write 触发器从 profiles 覆盖（客户端传值不可信），
    // status 强制进待审，防止客户端绕过审核直接发布。
    const { data, error } = await supabase
      .from('posts')
      .insert({
        type: post.type,
        title: post.title,
        category: post.category,
        summary: post.summary ?? '',
        points: post.points ?? [],
        usage: post.usage ?? '',
        link: post.acquire?.link ?? '',
        zip: post.acquire?.zip ?? '',
        tags: post.tags ?? [],
        media: post.media ?? [],
        acquire: post.acquire ?? {},
        status: 'pending-review',
      })
      .select()
      .single();
    if (error) throw error;
    return { ok: true, post: mapPost(data) };
  } catch (e) {
    console.error('[repository] createPost 失败：', e?.message || e);
    return { ok: false, error: e?.message || String(e) };
  }
}

/**
 * 更新个人资料（REQ-P1-02：轻量认证）。
 * guard_profile_update 触发器允许普通用户改 display_name / dept / title / employee_no，
 * 禁止改 id / username / email / role / created_at。
 * @param {string} userId profiles.id（即 auth.users.id）
 * @param {{display_name?:string, dept?:string, title?:string, employee_no?:string}} patch 要更新的字段
 * @returns {Promise<{ok:boolean, error?:string}>}
 */
export async function updateProfile(userId, { display_name, dept, title, employee_no } = {}) {
  if (!isSupabaseConfigured || !supabase || !userId) {
    return { ok: false, error: '后端未接入或参数缺失' };
  }
  try {
    const patch = {};
    if (display_name !== undefined) patch.display_name = display_name;
    if (dept !== undefined) patch.dept = dept;
    if (title !== undefined) patch.title = title;
    if (employee_no !== undefined) patch.employee_no = employee_no;
    const { error } = await supabase.from('profiles').update(patch).eq('id', userId);
    if (error) throw error;
    return { ok: true };
  } catch (e) {
    console.error('[repository] updateProfile 失败：', e?.message || e);
    return { ok: false, error: e?.message || String(e) };
  }
}

/**
 * 新增一条评论（v2.2 增强：.insert().select().single() 返回真实 comment，含 mine 派生）。
 * @param {string} postId 帖子 id
 * @param {{name:string,dept:string}} author 评论作者
 * @param {string} content 评论内容
 * @param {number} [rating=0] 评分
 * @returns {Promise<{ok:boolean, comment?:Object, error?:string}>}
 */
export async function addComment(postId, author, content, rating = 0) {
  if (!isSupabaseConfigured || !supabase) {
    return { ok: false, error: '后端未接入' };
  }
  try {
    const { data: authData, error: authError } = await supabase.auth.getUser();
    if (authError) throw authError;
    const userId = authData?.user?.id;
    // comments 表没有 mine 列：不持久化 mine，读取时按 user_id === 当前用户派生。
    const { data, error } = await supabase
      .from('comments')
      .insert({
        post_id: postId,
        user_id: userId,
        author_name: author?.name,
        author_dept: author?.dept,
        content,
        at: new Date().toISOString().slice(0, 16).replace('T', ' '),
        rating,
      })
      .select()
      .single();
    if (error) throw error;
    return { ok: true, comment: mapComment(data, userId) };
  } catch (e) {
    // 已接入后端时写入失败必须显式报错，不静默吞掉
    console.error('[repository] addComment 失败：', e?.message || e);
    return { ok: false, error: e?.message || String(e) };
  }
}

/**
 * 给帖子评分（按 post_id + user_id 幂等 upsert；v2.2 统一返回 {ok,error?}，失败不吞错）。
 * @param {string} postId 帖子 id
 * @param {string} userId 用户 id
 * @param {number} value 星级
 * @returns {Promise<{ok:boolean, error?:string}>}
 */
export async function ratePost(postId, userId, value) {
  if (!isSupabaseConfigured || !supabase) return { ok: false, error: '后端未接入' };
  try {
    const { error } = await supabase
      .from('ratings')
      .upsert({ post_id: postId, user_id: userId, value }, { onConflict: 'post_id,user_id' });
    if (error) throw error;
    return { ok: true };
  } catch (e) {
    console.error('[repository] ratePost 失败：', e?.message || e);
    return { ok: false, error: e?.message || String(e) };
  }
}

/**
 * 保存草稿（v2.2：去离线 id 由 DB 生成 UUID；返回真实 draft）。
 * @param {Object} draft 草稿内容（title/category/type/summary/body/usage/link/zip/tags/words）
 * @returns {Promise<{ok:boolean, draft?:Object, error?:string}>}
 */
export async function saveDraft(draft) {
  if (!isSupabaseConfigured || !supabase || !draft) {
    return { ok: false, error: '后端未接入或参数缺失' };
  }
  try {
    const { data, error } = await supabase
      .from('drafts')
      .insert({
        title: draft.title,
        category: draft.category,
        type: draft.type,
        summary: draft.summary ?? '',
        body: draft.body ?? '',
        usage: draft.usage ?? '',
        link: draft.link ?? '',
        zip: draft.zip ?? '',
        tags: draft.tags ?? [],
        words: draft.words ?? 0,
        updated_at: new Date().toISOString(),
      })
      .select()
      .single();
    if (error) throw error;
    return { ok: true, draft: mapDraft(data) };
  } catch (e) {
    console.error('[repository] saveDraft 失败：', e?.message || e);
    return { ok: false, error: e?.message || String(e) };
  }
}

/**
 * 删除草稿（v2.2：统一返回 {ok,error?}）。
 * @param {string} id 草稿 id
 * @returns {Promise<{ok:boolean, error?:string}>}
 */
export async function deleteDraft(id) {
  if (!isSupabaseConfigured || !supabase) return { ok: false, error: '后端未接入' };
  try {
    const { error } = await supabase.from('drafts').delete().eq('id', id);
    if (error) throw error;
    return { ok: true };
  } catch (e) {
    console.error('[repository] deleteDraft 失败：', e?.message || e);
    return { ok: false, error: e?.message || String(e) };
  }
}

/**
 * 切换收藏（v2.2 真写：查 → insert/delete → {ok, action}）。
 * @param {string} postId 帖子 id
 * @param {string} userId 用户 id
 * @returns {Promise<{ok:boolean, action?:'added'|'removed', error?:string}>}
 */
export async function toggleFavorite(postId, userId) {
  if (!isSupabaseConfigured || !supabase) return { ok: false, error: '后端未接入' };
  try {
    const { data, error } = await supabase
      .from('favorites')
      .select('id')
      .eq('post_id', postId)
      .eq('user_id', userId)
      .maybeSingle();
    if (error) throw error;
    if (data) {
      const { error: delErr } = await supabase.from('favorites').delete().eq('id', data.id);
      if (delErr) throw delErr;
      return { ok: true, action: 'removed' };
    }
    const { error: insErr } = await supabase.from('favorites').insert({ post_id: postId, user_id: userId });
    if (insErr) throw insErr;
    return { ok: true, action: 'added' };
  } catch (e) {
    console.error('[repository] toggleFavorite 失败：', e?.message || e);
    return { ok: false, error: e?.message || String(e) };
  }
}

/**
 * 拉取当前用户收藏的帖子 id 数组（v2.2 hydrate 并入，Q6 硬缺口）。
 * @param {string} userId 用户 id
 * @returns {Promise<string[]>}
 */
export async function fetchFavorites(userId) {
  if (!isSupabaseConfigured || !supabase || !userId) return [];
  try {
    const { data, error } = await supabase.from('favorites').select('post_id').eq('user_id', userId);
    if (error) throw error;
    return (data || []).map((r) => r.post_id);
  } catch (e) {
    console.warn('[repository] fetchFavorites 失败：', e?.message || e);
    return [];
  }
}

/**
 * 审核三连（v2.2 P0-01：admin client 直写，无需 RPC）。
 * ① PATCH posts → ② INSERT audit_logs（guard 自动填 actor）→ ③ INSERT notifications（通知作者）。
 * posts 成功即 ok:true；audit/notif 失败附 warn，不整体失败。
 * @param {string} postId 帖子 id
 * @param {('approve'|'reject'|'takedown')} action 动作
 * @param {string} [reason=''] 拒绝/下架理由
 * @returns {Promise<{ok:boolean, post?:Object, warn?:string, error?:string}>}
 */
export async function moderatePost(postId, action, reason = '') {
  if (!isSupabaseConfigured || !supabase) return { ok: false, error: '后端未接入' };
  try {
    // ① 先查帖子（取作者与标题，供通知/审计）
    const { data: row, error: fetchErr } = await supabase
      .from('posts')
      .select('id, author_id, title, status')
      .eq('id', postId)
      .single();
    if (fetchErr) throw fetchErr;

    // ② PATCH posts（guard_post_write 对 admin 放行；RLS 管理员更新放行）
    const map = { approve: 'normal', reject: 'rejected', takedown: 'taken-down' };
    const { data: updated, error: updErr } = await supabase
      .from('posts')
      .update({
        status: map[action],
        review_result: action === 'approve' ? 'approved' : action,
        ...(action === 'reject' || action === 'takedown' ? { reject_reason: reason } : {}),
      })
      .eq('id', postId)
      .select()
      .single();
    if (updErr) throw updErr;

    // ③ INSERT audit_logs（guard_audit_log_write 自动填 actor / at / target）
    const label = action === 'approve' ? '通过' : action === 'reject' ? '拒绝' : '下架';
    const { error: auditErr } = await supabase.from('audit_logs').insert({
      actor_id: null, // guard 自动填 auth.uid() + actor_name
      action: label,
      target_post_id: postId,
      target_title: row.title,
      note: reason || '管理员在审核队列中处理',
    });

    // ④ INSERT notifications（通知作者本人，Q4）
    const { error: notifErr } = await supabase.from('notifications').insert({
      recipient_id: row.author_id,
      type: 'review',
      title: `审核结果：${label}`,
      description: `你的内容「${row.title}」已${label}${reason ? '，原因：' + reason : ''}`,
      unread: true,
      at: new Date().toISOString(),
    });

    if (auditErr) console.warn('[repository] moderatePost audit 写入失败：', auditErr?.message || auditErr);
    if (notifErr) console.warn('[repository] moderatePost notif 写入失败：', notifErr?.message || notifErr);
    return {
      ok: true,
      post: mapPost(updated),
      warn: auditErr || notifErr ? '审计或通知写入失败' : undefined,
    };
  } catch (e) {
    console.error('[repository] moderatePost 失败：', e?.message || e);
    return { ok: false, error: e?.message || String(e) };
  }
}

/**
 * 管理员彻底删除帖子（v2.5 REQ-V25-07：走 SECURITY DEFINER RPC）。
 * RPC 事务内：校验管理员 → 写审计（action='删除'，target_post_id 删帖后置空保留）→
 * 删 posts 行（FK 级联清 comments/ratings/favorites/view_dedup/likes）→ 返回 storage_url[]。
 * storage 文件删除是 best-effort：删行不可回滚，文件清理失败只 warn，绝不把整单判失败。
 * @param {string} postId 帖子 id
 * @param {string} [reason=''] 删除原因（normal 删帖前端强制必填；非 normal 可选）
 * @returns {Promise<{ok:boolean, warn?:string, error?:string}>}
 */
export async function deletePost(postId, reason = '') {
  if (!isSupabaseConfigured || !supabase) return { ok: false, error: '后端未接入' };
  try {
    const { data, error } = await supabase.rpc('admin_delete_post', {
      p_post_id: postId,
      p_reason: reason,
    });
    if (error) throw error;
    // RPC 返回 storage_url 数组（media[] + acquire.file）；seed 假 URL 由 pathFromPublicUrl 滤掉
    const urls = (data || []).map((row) => row?.storage_url).filter(Boolean);
    if (urls.length) {
      const clean = await removeUploadedFiles(urls);
      if (!clean.ok) {
        return { ok: true, warn: `帖子已删除，但部分关联文件清理失败：${clean.error || '未知错误'}` };
      }
    }
    return { ok: true };
  } catch (e) {
    console.error('[repository] deletePost 失败：', e?.message || e);
    return { ok: false, error: e?.message || String(e) };
  }
}

/**
 * 单条通知标记已读（v2.2 P0-06）。
 * @param {string} id 通知 id
 * @returns {Promise<{ok:boolean, error?:string}>}
 */
export async function markNotificationRead(id) {
  if (!isSupabaseConfigured || !supabase) return { ok: false, error: '后端未接入' };
  try {
    const { error } = await supabase.from('notifications').update({ unread: false }).eq('id', id);
    if (error) throw error;
    return { ok: true };
  } catch (e) {
    console.error('[repository] markNotificationRead 失败：', e?.message || e);
    return { ok: false, error: e?.message || String(e) };
  }
}

/**
 * 全部通知标记已读（v2.2 P0-06）。
 * v2.4：0009 补「管理员更新广播」RLS 后，管理员可一并标广播行（recipient_id=null）；
 * 普通用户仅更新自己的行（广播行被 RLS 过滤，静默跳过）。
 * @returns {Promise<{ok:boolean, error?:string}>}
 */
export async function markAllNotificationsRead() {
  if (!isSupabaseConfigured || !supabase) return { ok: false, error: '后端未接入' };
  try {
    const { data: authData } = await supabase.auth.getUser();
    const userId = authData?.user?.id;
    const { error } = await supabase
      .from('notifications')
      .update({ unread: false })
      .or(`recipient_id.eq.${userId},recipient_id.is.null`);
    if (error) throw error;
    return { ok: true };
  } catch (e) {
    console.error('[repository] markAllNotificationsRead 失败：', e?.message || e);
    return { ok: false, error: e?.message || String(e) };
  }
}

/**
 * 作者撤回帖子（v2.2 P0-07：走 SECURITY DEFINER RPC，guard 事务级豁免）。
 * @param {string} postId 帖子 id
 * @returns {Promise<{ok:boolean, error?:string}>}
 */
export async function withdrawPost(postId) {
  if (!isSupabaseConfigured || !supabase) return { ok: false, error: '后端未接入' };
  try {
    const { error } = await supabase.rpc('withdraw_post', { p_post_id: postId });
    if (error) throw error;
    return { ok: true };
  } catch (e) {
    console.error('[repository] withdrawPost 失败：', e?.message || e);
    return { ok: false, error: e?.message || String(e) };
  }
}

/**
 * 作者整改后重新提交（v2.2 P0-07：走 SECURITY DEFINER RPC，guard 事务级豁免）。
 * @param {string} postId 帖子 id
 * @returns {Promise<{ok:boolean, error?:string}>}
 */
export async function republishPost(postId) {
  if (!isSupabaseConfigured || !supabase) return { ok: false, error: '后端未接入' };
  try {
    const { error } = await supabase.rpc('republish_post', { p_post_id: postId });
    if (error) throw error;
    return { ok: true };
  } catch (e) {
    console.error('[repository] republishPost 失败：', e?.message || e);
    return { ok: false, error: e?.message || String(e) };
  }
}

/**
 * 新增敏感词（v2.3 V23-02：写 sensitive_words + 审计「词库更新」）。
 * unique(word) 冲突转友好错误「已在词库中」。
 * @param {string} word 敏感词
 * @returns {Promise<{ok:boolean, warn?:string, error?:string}>}
 */
export async function addSensitiveWord(word) {
  if (!isSupabaseConfigured || !supabase || !word) {
    return { ok: false, error: '后端未接入或参数缺失' };
  }
  try {
    const trimmed = word.trim();
    if (!trimmed) return { ok: false, error: '请输入要新增的敏感词' };
    const { data: inserted, error } = await supabase
      .from('sensitive_words')
      .insert({ word: trimmed })
      .select('word')
      .single();
    if (error) {
      // unique(word) 冲突：友好提示（与 reducer ADD_SENSITIVE_WORD 的「已在词库中」口径一致）
      if (/duplicate key|unique/i.test(error.message || '')) {
        return { ok: false, error: `「${trimmed}」已在词库中` };
      }
      throw error;
    }
    // 审计闭环（Q6）：admin 写审计 RLS 已放行 + guard 自动填 actor
    const { error: auditErr } = await supabase.from('audit_logs').insert({
      action: '词库更新',
      target: inserted?.word || trimmed,
      note: '新增敏感词',
    });
    return { ok: true, warn: auditErr ? '审计写入失败' : undefined };
  } catch (e) {
    console.error('[repository] addSensitiveWord 失败：', e?.message || e);
    return { ok: false, error: e?.message || String(e) };
  }
}

/**
 * 删除敏感词（v2.3 V23-02：DELETE sensitive_words + 审计「词库更新」）。
 * @param {string} word 敏感词
 * @returns {Promise<{ok:boolean, warn?:string, error?:string}>}
 */
export async function removeSensitiveWord(word) {
  if (!isSupabaseConfigured || !supabase || !word) {
    return { ok: false, error: '后端未接入或参数缺失' };
  }
  try {
    const trimmed = word.trim();
    const { error } = await supabase.from('sensitive_words').delete().eq('word', trimmed);
    if (error) throw error;
    const { error: auditErr } = await supabase.from('audit_logs').insert({
      action: '词库更新',
      target: trimmed,
      note: '移除敏感词',
    });
    return { ok: true, warn: auditErr ? '审计写入失败' : undefined };
  } catch (e) {
    console.error('[repository] removeSensitiveWord 失败：', e?.message || e);
    return { ok: false, error: e?.message || String(e) };
  }
}

/**
 * 阅读量 +1（v2.3 V23-03：supabase.rpc('record_view')，fire-and-forget 封装）。
 * 失败静默（不 toast 打扰浏览者），返回 {ok,error?} 供调用方决定。
 * @param {string} postId 帖子 id
 * @returns {Promise<{ok:boolean, error?:string}>}
 */
export async function recordView(postId) {
  if (!isSupabaseConfigured || !supabase || !postId) return { ok: false, error: '后端未接入' };
  try {
    const { error } = await supabase.rpc('record_view', { p_post_id: postId });
    if (error) throw error;
    return { ok: true };
  } catch (e) {
    console.warn('[repository] recordView 失败（已吞错，不影响阅读）：', e?.message || e);
    return { ok: false, error: e?.message || String(e) };
  }
}

/* ------------------------------------------------------------------
 * v2.4 XHR 直传 + 清理链路（REQ-V24-03/06）
 * ------------------------------------------------------------------ */

function extOf(name = '') {
  const m = /\.([a-zA-Z0-9]+)$/.exec(String(name));
  return m ? m[1].toLowerCase() : '';
}

function randomObjectName(ext = '') {
  const id = typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
    ? crypto.randomUUID()
    : `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
  return ext ? `${id}.${ext}` : id;
}

/**
 * XHR 直传 Storage（v2.4 REQ-V24-03，方案 A）。
 * 写入端点：{SUPABASE_URL}/storage/v1/object/{bucket}/{path}（不带 /public）；
 * 读取 URL 用 getPublicUrl 拼。支持 xhr.upload.onprogress 真实进度（0→100）。
 * @param {{purpose:('media'|'file'), file:File, onProgress?:(percent:number)=>void}} opts
 * @returns {Promise<{ok:boolean, path?:string, url?:string, error?:string}>}
 */
export async function uploadFileToStorage({ purpose, file, onProgress } = {}) {
  if (!isSupabaseConfigured || !supabase || !file) return { ok: false, error: '后端未接入或参数缺失' };
  try {
    const prefix = purpose === 'file' ? STORAGE_PATHS.files : STORAGE_PATHS.media;
    const path = `${prefix}/${randomObjectName(extOf(file.name))}`;
    const { data: sessionData } = await supabase.auth.getSession();
    const token = sessionData?.session?.access_token;
    if (!token) return { ok: false, error: '未登录，无法上传' };
    const url = `${SUPABASE_URL}/storage/v1/object/${STORAGE_BUCKET}/${path}`;
    const result = await new Promise((resolve, reject) => {
      const xhr = new XMLHttpRequest();
      xhr.open('POST', url);
      xhr.setRequestHeader('Authorization', `Bearer ${token}`);
      if (file.type) xhr.setRequestHeader('Content-Type', file.type);
      xhr.upload.onprogress = (e) => {
        if (e.lengthComputable && onProgress) onProgress(Math.round((e.loaded / e.total) * 100));
      };
      xhr.onload = () => {
        if (xhr.status >= 200 && xhr.status < 300) resolve({ ok: true });
        else {
          let msg = `HTTP ${xhr.status}`;
          try { const j = JSON.parse(xhr.responseText); msg = j?.message || j?.error || msg; } catch {}
          reject(new Error(msg));
        }
      };
      xhr.onerror = () => reject(new Error('网络错误'));
      xhr.send(file);
    });
    if (!result.ok) return result;
    const { data } = supabase.storage.from(STORAGE_BUCKET).getPublicUrl(path);
    return { ok: true, path, url: data?.publicUrl ?? '' };
  } catch (e) {
    console.error('[repository] uploadFileToStorage 失败：', e?.message || e);
    return { ok: false, error: e?.message || String(e) };
  }
}

/**
 * publicUrl → storage path 反解；已传相对路径（media/ 或 files/ 开头）时原样返回。
 * @param {string} url 形如 https://{ref}.supabase.co/storage/v1/object/public/skillhub/media/x.ext
 * @returns {string} 形如 media/x.ext；无法识别返回 ''
 */
export function pathFromPublicUrl(url = '') {
  const marker = `/object/public/${STORAGE_BUCKET}/`;
  const idx = String(url).indexOf(marker);
  if (idx >= 0) return String(url).slice(idx + marker.length);
  const s = String(url);
  if (s.startsWith(`${STORAGE_PATHS.media}/`) || s.startsWith(`${STORAGE_PATHS.files}/`)) return s;
  return '';
}

/**
 * 删除 Storage 对象（可传 publicUrl 或相对路径；「本人删除」策略已就绪）。
 * 失败 console.warn 吞错，不阻塞主流程（清理是 best-effort）。
 * @param {string[]} paths url 或相对路径数组
 * @returns {Promise<{ok:boolean, error?:string}>}
 */
export async function removeUploadedFiles(paths = []) {
  const valid = (Array.isArray(paths) ? paths : [paths]).map(pathFromPublicUrl).filter(Boolean);
  if (!isSupabaseConfigured || !supabase || !valid.length) return { ok: true };
  try {
    const { error } = await supabase.storage.from(STORAGE_BUCKET).remove(valid);
    return error ? { ok: false, error: error.message } : { ok: true };
  } catch (e) {
    console.warn('[repository] removeUploadedFiles 失败（已吞错）：', e?.message || e);
    return { ok: false, error: e?.message || String(e) };
  }
}

/**
 * 撤回时清空帖子 acquire.file（PATCH posts；guard 允许作者改 acquire，不在禁改列表）。
 * @param {string} postId 帖子 id
 * @returns {Promise<{ok:boolean, error?:string}>}
 */
export async function clearAcquireFile(postId) {
  if (!isSupabaseConfigured || !supabase || !postId) return { ok: false, error: '后端未接入' };
  try {
    const { data: row, error: fetchErr } = await supabase
      .from('posts')
      .select('acquire')
      .eq('id', postId)
      .single();
    if (fetchErr) throw fetchErr;
    const acquire = { ...(row?.acquire || {}), file: null };
    const { error } = await supabase.from('posts').update({ acquire }).eq('id', postId);
    if (error) throw error;
    return { ok: true };
  } catch (e) {
    console.error('[repository] clearAcquireFile 失败：', e?.message || e);
    return { ok: false, error: e?.message || String(e) };
  }
}

/* ------------------------------------------------------------------
 * 兜底导出（供 UI 在「未接入后端」时直接引用，行为同 seed）
 * ------------------------------------------------------------------ */
export {
  POSTS,
  COMMENTS,
  DRAFTS,
  MY_REVIEWS,
  MY_RATINGS,
  AUDIT_LOG,
  NOTIFICATIONS,
  CURRENT_USER,
  HOME_TOP10,
  HOME_RECOMMENDED,
};

// 透传后端接入状态，方便 UI 显示「后端未接入」提示
export { isSupabaseConfigured };
