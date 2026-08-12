import React, { createContext, useCallback, useContext, useEffect, useMemo, useReducer } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../lib/useAuth.jsx';
import { initialState, reducer } from './reducer.js';
import { friendlyMessage } from '../utils/friendlyError.js';
import { detectSensitiveWords, selectDiscoverResults, visiblePosts } from './selectors.js';
import {
  isSupabaseConfigured,
  fetchPosts,
  fetchAllComments,
  fetchDrafts,
  fetchReviews,
  fetchRatings,
  fetchNotifications,
  fetchAuditLog,
  fetchSensitiveWords,
  fetchFavorites,
  addComment as repoAddComment,
  ratePost as repoRatePost,
  toggleFavorite as repoToggleFavorite,
} from '../data/repository.js';

const AppContext = createContext(null);

export function AppProvider({ children, initialOverrides }) {
  const [state, dispatch] = useReducer(
    reducer,
    initialOverrides ? { ...initialState, ...initialOverrides } : initialState
  );
  const routerNavigate = useNavigate();
  const { user: authUser } = useAuth();

  // 把真实登录态（来自 useAuth / Supabase 会话）持续同步进 reducer，
  // 这样 selectors 和页面里所有读 state.auth.isLoggedIn / role 的位置不会再因为
  // initialState 没有 auth 字段而读 undefined 崩溃。
  useEffect(() => {
    dispatch({ type: 'SET_AUTH', user: authUser });
  }, [authUser]);

  // 后端接入时，挂载即从 Supabase 并行拉取全部业务数据，整体 hydrate 进 state。
  // 未接入（isSupabaseConfigured === false）时跳过，保留 seed 兜底，演示态照常渲染。
  // v2.2：hydrate 增 fetchFavorites 并入；依赖 authUser?.id —— 登录态恢复后触发二次 hydrate，
  // 保证刷新后收藏态不丢（Q6 硬缺口）。
  useEffect(() => {
    if (!isSupabaseConfigured) return;
    let cancelled = false;
    (async () => {
      try {
        const [
          posts, comments, drafts, reviews, ratings, notifications, auditLog, sensitiveWords, favorites,
        ] = await Promise.all([
          fetchPosts(),
          fetchAllComments(),
          fetchDrafts(),
          fetchReviews(),
          fetchRatings(),
          fetchNotifications(),
          fetchAuditLog(),
          fetchSensitiveWords(),
          fetchFavorites(authUser?.id),
        ]);
        if (cancelled) return;
        dispatch({
          type: 'HYDRATE',
          payload: { posts, comments, drafts, reviews, ratings, notifications, auditLog, sensitiveWords, favorites },
        });
      } catch (e) {
        // 任何失败都不影响已渲染的 seed 数据；
        // v2.5 REQ-V25-03：兜底 dispatch HYDRATE（payload 空）置 hydrated=true，
        // 避免真库模式下 hydrate 失败导致全站永久骨架屏。
        console.warn('[AppContext] hydrate 失败，保留 seed 数据：', e?.message || e);
        dispatch({ type: 'HYDRATE', payload: {} });
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [isSupabaseConfigured, authUser?.id]);

  const showToast = useCallback((message, severity = 'success') => {
    dispatch({ type: 'SHOW_TOAST', message, severity });
  }, []);

  const requireLogin = useCallback(
    (actionName) => {
      if (authUser) return true;
      showToast(`${actionName}需要先登录账号`, 'warning');
      routerNavigate('/login');
      return false;
    },
    [authUser, routerNavigate, showToast]
  );

  // v2.6 REQ-V26-01：离线演示态角色切换（真库模式不会被调用，role 由 useAuth 同步）
  const setRole = useCallback((role) => {
    dispatch({ type: 'SET_ROLE', role });
  }, []);

  // 打开帖子详情：走 react-router 的 /post/:id 路由（注意是 /post 不是 /detail）
  const openPost = useCallback(
    (postId) => {
      routerNavigate('/post/' + postId);
    },
    [routerNavigate]
  );

  // v2.2 双轨：真库模式先调 repository 成功再 dispatch，失败 toast + 本地不动；
  // 返回 Promise<boolean> 供页面决定清空输入/保留现场。离线演示态走原 reducer 路径。
  const toggleFavorite = useCallback(
    async (postId) => {
      if (!requireLogin('收藏')) return false;
      if (!isSupabaseConfigured) {
        dispatch({ type: 'TOGGLE_FAVORITE', postId });
        return true;
      }
      if (!authUser) return false;
      const res = await repoToggleFavorite(postId, authUser.id);
      if (!res.ok) {
        console.warn('[AppContext] toggleFavorite 失败：', res.error);
        showToast(friendlyMessage(res.error), 'error');
        return false;
      }
      dispatch({ type: 'TOGGLE_FAVORITE', postId });
      return true;
    },
    [requireLogin, isSupabaseConfigured, authUser, repoToggleFavorite, showToast]
  );

  const ratePost = useCallback(
    async (postId, value) => {
      if (!requireLogin('评分')) return false;
      if (!isSupabaseConfigured) {
        dispatch({ type: 'RATE_POST', postId, value });
        return true;
      }
      if (!authUser) return false;
      const res = await repoRatePost(postId, authUser.id, value);
      if (!res.ok) {
        console.warn('[AppContext] ratePost 失败：', res.error);
        showToast(friendlyMessage(res.error), 'error');
        return false;
      }
      dispatch({ type: 'RATE_POST', postId, value });
      return true;
    },
    [requireLogin, isSupabaseConfigured, authUser, repoRatePost, showToast]
  );

  const addComment = useCallback(
    async (postId, postTitle, content, rating) => {
      if (!requireLogin('评价')) return false;
      if (!isSupabaseConfigured) {
        dispatch({ type: 'ADD_COMMENT', postId, postTitle, content, rating });
        return true;
      }
      const res = await repoAddComment(
        postId,
        { name: authUser?.display_name || authUser?.username || '', dept: authUser?.dept || '' },
        content,
        rating || 0
      );
      if (!res.ok) {
        console.warn('[AppContext] addComment 失败：', res.error);
        showToast(friendlyMessage(res.error), 'error');
        return false;
      }
      // 用返回的真实 comment（含 mine 派生）覆盖本地拼装
      dispatch({ type: 'ADD_COMMENT', postId, postTitle, content, rating, comment: res.comment });
      return true;
    },
    [requireLogin, isSupabaseConfigured, authUser, repoAddComment, showToast]
  );

  const value = useMemo(
    () => ({
      state,
      dispatch,
      authUser,
      isSupabaseConfigured,
      showToast,
      requireLogin,
      toggleFavorite,
      ratePost,
      addComment,
      navigate: routerNavigate,
      openPost,
      setRole,
    }),
    [state, authUser, isSupabaseConfigured, showToast, requireLogin, toggleFavorite, ratePost, addComment, routerNavigate, openPost, setRole]
  );

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
}

export function useApp() {
  const context = useContext(AppContext);
  if (!context) throw new Error('useApp 必须在 AppProvider 内部使用');
  return context;
}

export { initialState, reducer };
export { detectSensitiveWords, selectDiscoverResults, visiblePosts };
