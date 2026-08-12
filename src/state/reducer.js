/**
 * 纯状态逻辑模块（无 React 依赖，便于单元测试）。
 * 内容自 AppContext.jsx 原样搬出，行为零改动。
 */
import {
  POSTS,
  COMMENTS,
  DRAFTS,
  MY_REVIEWS,
  MY_RATINGS,
  AUDIT_LOG,
  NOTIFICATIONS,
  CURRENT_USER,
} from '../data/seed.js';
import { SENSITIVE_WORDS } from '../data/constants.js';
import { uid, today, nowTime } from '../utils/format.js';

export const initialState = {
  user: CURRENT_USER,
  // auth 当前会话视图：由 AppProvider 从真 useAuth(user) 同步过来，
  // 这里默认 undefined-safe 的占位，避免 selectors / pages 读到 undefined。
  auth: { isLoggedIn: false, role: 'user' },
  // v2.5 REQ-V25-03：真库模式数据是否已 hydrate（初值 false，HYDRATE 后 true；
  // hydrate 失败由 AppContext 兜底 dispatch HYDRATE 置 true，防死骨架屏）。
  // 离线演示态忽略该字段（useSimulatedLoading 仍走固定延时）。
  hydrated: false,
  posts: POSTS,
  comments: COMMENTS,
  drafts: DRAFTS,
  reviews: MY_REVIEWS,
  ratings: MY_RATINGS,
  favorites: [],
  auditLog: AUDIT_LOG,
  notifications: NOTIFICATIONS,
  sensitiveWords: SENSITIVE_WORDS,
  search: { keyword: '', category: '全部', sort: 'hot' },
  toast: { open: false, message: '', severity: 'success' },
  demoProgress: [],
  moreOpen: false,
};

function pushAudit(log, action, target, note, actorRole) {
  const entry = {
    id: uid('a'),
    at: `${today()} ${nowTime()}`,
    actor: actorRole === 'admin' ? `${CURRENT_USER.name}（管理员）` : CURRENT_USER.name,
    action,
    target,
    note,
  };
  return [entry, ...log];
}

export function reducer(state, action) {
  switch (action.type) {
    case 'TOGGLE_FAVORITE': {
      const has = state.favorites.includes(action.postId);
      const favorites = has
        ? state.favorites.filter((id) => id !== action.postId)
        : [action.postId, ...state.favorites];
      const posts = state.posts.map((p) =>
        p.id === action.postId ? { ...p, favs: Math.max(0, p.favs + (has ? -1 : 1)) } : p
      );
      return {
        ...state,
        favorites,
        posts,
        toast: {
          open: true,
          message: has ? '已取消收藏' : '已加入收藏，可在「我的 - 收藏」查看',
          severity: has ? 'info' : 'success',
        },
      };
    }

    case 'RATE_POST': {
      const prev = state.ratings[action.postId];
      const ratings = { ...state.ratings, [action.postId]: action.value };
      const posts = state.posts.map((p) => {
        if (p.id !== action.postId) return p;
        const count = prev ? p.ratingCount : p.ratingCount + 1;
        const total = p.rating * p.ratingCount - (prev || 0) + action.value;
        return { ...p, ratingCount: count, rating: count ? Number((total / count).toFixed(1)) : 0 };
      });
      return {
        ...state,
        ratings,
        posts,
        toast: { open: true, message: `评分已提交：你给了 ${action.value} 星`, severity: 'success' },
      };
    }

    case 'ADD_COMMENT': {
      const list = state.comments[action.postId] || [];
      // v2.2：真库模式用 repository 返回的真实 comment（含 mine 派生）；离线态走本地拼装
      const item = action.comment
        ? action.comment
        : {
            id: uid('c'),
            author: { name: state.user.name, dept: state.user.dept },
            content: action.content,
            at: `${today()} ${nowTime()}`,
            rating: action.rating || 0,
            mine: true,
          };
      const reviews = [
        {
          id: uid('r'),
          postId: action.postId,
          postTitle: action.postTitle,
          content: item.content,
          at: item.at,
          rating: item.rating || 0,
        },
        ...state.reviews,
      ];
      return {
        ...state,
        comments: { ...state.comments, [action.postId]: [item, ...list] },
        reviews,
        toast: { open: true, message: '评价已发布', severity: 'success' },
      };
    }

    case 'PUBLISH_POST': {
      const post = action.post;
      return {
        ...state,
        posts: [post, ...state.posts],
        auditLog: pushAudit(state.auditLog, '提交', post.title, '用户提交新内容，进入待审队列', 'user'),
        notifications: [
          {
            id: uid('n'),
            at: `${today()} ${nowTime()}`,
            type: 'review',
            title: '新内容待审核',
            desc: `「${post.title}」已提交，等待管理员处理。`,
            unread: true,
          },
          ...state.notifications,
        ],
        toast: { open: true, message: '发布成功，已进入待审核队列', severity: 'success' },
      };
    }

    case 'PUBLISH_BLOCKED':
      return {
        ...state,
        toast: {
          open: true,
          message: `提交被拦截：命中敏感词「${action.words.join('、')}」`,
          severity: 'error',
        },
      };

    case 'SAVE_DRAFT': {
      const draft = {
        id: uid('d'),
        title: action.title || '未命名草稿',
        category: action.category || '效率工具',
        type: action.postType || 'skill',
        updatedAt: today(),
        words: action.words || 0,
      };
      return {
        ...state,
        drafts: [draft, ...state.drafts],
        toast: { open: true, message: '草稿已保存到「我的 - 草稿」', severity: 'success' },
      };
    }

    case 'DELETE_DRAFT':
      return {
        ...state,
        drafts: state.drafts.filter((d) => d.id !== action.draftId),
        toast: { open: true, message: '草稿已删除', severity: 'info' },
      };

    case 'WITHDRAW_POST': {
      const target = state.posts.find((p) => p.id === action.postId);
      return {
        ...state,
        posts: state.posts.map((p) => (p.id === action.postId ? { ...p, status: 'removed' } : p)),
        auditLog: pushAudit(state.auditLog, '撤回', target ? target.title : action.postId, '作者主动撤回', 'user'),
        toast: { open: true, message: '内容已撤回，前台不再展示', severity: 'info' },
      };
    }

    case 'REPUBLISH_POST': {
      const target = state.posts.find((p) => p.id === action.postId);
      return {
        ...state,
        posts: state.posts.map((p) =>
          p.id === action.postId ? { ...p, status: 'pending-review', reviewResult: undefined } : p
        ),
        auditLog: pushAudit(state.auditLog, '重提', target ? target.title : action.postId, '作者整改后重新提交', 'user'),
        toast: { open: true, message: '已重新提交审核', severity: 'success' },
      };
    }

    case 'MODERATE': {
      const target = state.posts.find((p) => p.id === action.postId);
      const map = {
        approve: { status: 'normal', reviewResult: 'approved', label: '通过', msg: '已通过审核，内容已对全员可见', severity: 'success' },
        reject: { status: 'rejected', reviewResult: 'rejected', label: '拒绝', msg: '已拒绝，作者可修改后重新提交', severity: 'warning' },
        takedown: { status: 'taken-down', reviewResult: 'taken-down', label: '下架', msg: '已下架，前台不再展示', severity: 'error' },
      };
      const cfg = map[action.action];
      if (!cfg || !target) {
        return { ...state, toast: { open: true, message: '操作失败：内容不存在', severity: 'error' } };
      }
      return {
        ...state,
        posts: state.posts.map((p) =>
          p.id === action.postId
            ? { ...p, status: cfg.status, reviewResult: cfg.reviewResult, rejectReason: action.reason || p.rejectReason }
            : p
        ),
        auditLog: pushAudit(state.auditLog, cfg.label, target.title, action.reason || '管理员在审核队列中处理', 'admin'),
        toast: { open: true, message: cfg.msg, severity: cfg.severity },
      };
    }

    // v2.5 REQ-V25-07：管理员彻底删除（离线演示态 / 真库 RPC 成功后统一走这里）
    case 'DELETE_POST': {
      const target = state.posts.find((p) => p.id === action.postId);
      // 帖子行移除；评论 / 评分 key 删除；收藏过滤该帖 id
      const posts = state.posts.filter((p) => p.id !== action.postId);
      const comments = { ...state.comments };
      delete comments[action.postId];
      const ratings = { ...state.ratings };
      delete ratings[action.postId];
      const favorites = state.favorites.filter((id) => id !== action.postId);
      // 离线演示态写本地审计（真库审计由 RPC 写，action.warn 只影响 toast）
      const auditLog = pushAudit(
        state.auditLog,
        '删除',
        target ? target.title : action.postId,
        action.reason || '管理员彻底删除',
        'admin'
      );
      const toast = action.warn
        ? { open: true, message: action.warn, severity: 'warning' }
        : { open: true, message: '已删除并清理关联数据', severity: 'success' };
      return { ...state, posts, comments, ratings, favorites, auditLog, toast };
    }

    case 'ADD_SENSITIVE_WORD': {
      const word = (action.word || '').trim();
      if (!word) {
        return { ...state, toast: { open: true, message: '请输入要新增的敏感词', severity: 'error' } };
      }
      if (state.sensitiveWords.includes(word)) {
        return { ...state, toast: { open: true, message: `「${word}」已在词库中`, severity: 'warning' } };
      }
      return {
        ...state,
        sensitiveWords: [...state.sensitiveWords, word],
        auditLog: pushAudit(state.auditLog, '词库更新', word, '新增敏感词', 'admin'),
        toast: { open: true, message: `已新增敏感词「${word}」`, severity: 'success' },
      };
    }

    case 'REMOVE_SENSITIVE_WORD':
      return {
        ...state,
        sensitiveWords: state.sensitiveWords.filter((w) => w !== action.word),
        auditLog: pushAudit(state.auditLog, '词库更新', action.word, '移除敏感词', 'admin'),
        toast: { open: true, message: `已移除敏感词「${action.word}」`, severity: 'info' },
      };

    case 'READ_NOTIFICATION':
      return {
        ...state,
        notifications: state.notifications.map((n) => (n.id === action.id ? { ...n, unread: false } : n)),
      };

    case 'READ_ALL_NOTIFICATIONS':
      return {
        ...state,
        notifications: state.notifications.map((n) => ({ ...n, unread: false })),
        toast: { open: true, message: '全部通知已标记为已读', severity: 'info' },
      };

    case 'SET_SEARCH':
      return { ...state, search: { ...state.search, ...action.patch } };

    case 'SHOW_TOAST':
      return {
        ...state,
        toast: { open: true, message: action.message, severity: action.severity || 'success' },
      };

    case 'CLOSE_TOAST':
      return { ...state, toast: { ...state.toast, open: false } };

    case 'MARK_DEMO_STEP':
      return {
        ...state,
        demoProgress: state.demoProgress.includes(action.step)
          ? state.demoProgress
          : [...state.demoProgress, action.step],
      };

    case 'RESET_DEMO':
      return {
        ...state,
        demoProgress: [],
        toast: { open: true, message: '演示进度已重置', severity: 'info' },
      };

    case 'SET_MORE_OPEN':
      return { ...state, moreOpen: action.open };

    case 'SET_AUTH': {
      // AppContext 在 useAuth(user) 变化时把会话注入 reducer，
      // 这样 selectors.js / DetailPage 等依赖 state.auth.* 的位置永远有兜底值。
      const u = action.user;
      return {
        ...state,
        auth: { isLoggedIn: !!u, role: u?.role || 'user' },
        // 登录后把真实身份同步进 state.user，替换 seed 的演示身份（张三）；
        // 透传 title / joinedAt / employee_no，供个人主页与发布页身份快照使用。
        user: u
          ? {
              name: u.display_name || u.username || '',
              dept: u.dept || '',
              title: u.title || '',
              role: u.role || 'user',
              joinedAt: u.joinedAt || '',
              employee_no: u.employee_no || '',
            }
          : state.user,
      };
    }

    case 'SET_ROLE': {
      // 仅离线演示态使用：AdminPage 切换管理员/普通用户身份。
      // 真库模式 role 由 useAuth → SET_AUTH 同步，SET_ROLE 不会被调用。
      return { ...state, auth: { ...state.auth, role: action.role } };
    }

    case 'HYDRATE': {
      // 数据访问层（repository）从后端拉取成功后整体回填业务字段。
      // 只替换 payload 中存在的字段，其余保留（含 seed 初值 / 客户端交互结果），
      // 这样即使部分请求失败回落 seed，也不会清空其它已正确加载的数据。
      // v2.5 REQ-V25-03：无条件置 hydrated=true（含失败兜底，由 AppContext catch 触发），
      // 真库模式下 useSimulatedLoading 据此关闭骨架屏，不再有固定 400-600ms 假加载。
      const p = action.payload || {};
      return {
        ...state,
        hydrated: true,
        posts: p.posts ?? state.posts,
        comments: p.comments ?? state.comments,
        drafts: p.drafts ?? state.drafts,
        reviews: p.reviews ?? state.reviews,
        ratings: p.ratings ?? state.ratings,
        favorites: p.favorites ?? state.favorites, // v2.2：收藏 hydrate（Q6）
        auditLog: p.auditLog ?? state.auditLog,
        notifications: p.notifications ?? state.notifications,
        sensitiveWords: p.sensitiveWords ?? state.sensitiveWords,
      };
    }

    default:
      return state;
  }
}

export default reducer;
