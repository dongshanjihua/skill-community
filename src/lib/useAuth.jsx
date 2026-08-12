import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from 'react';
import { isSupabaseConfigured, supabase } from './supabaseClient.js';

const AuthContext = createContext(null);
const USERNAME_PATTERN = /^[a-zA-Z0-9_-]{3,32}$/;

function unavailableResult() {
  return {
    data: null,
    error: new Error('后端尚未配置，请先在 .env 中填写 Supabase 项目地址和公开密钥。'),
  };
}

function normalizeUsername(username) {
  return String(username || '').trim().toLowerCase();
}

function authEmail(username) {
  // 注意：Supabase 的 signup 会拒绝保留/特殊 TLD（如 .local），必须用合法域名
  return `${normalizeUsername(username)}@skillhub.com`;
}

/**
 * 认证上下文：统一管理 Supabase 会话与 profiles 用户档案。
 * 角色只从数据库 profiles.role 读取，前端不允许自行切换或伪造管理员身份。
 */
export function AuthProvider({ children }) {
  const [authUser, setAuthUser] = useState(null);
  const [profile, setProfile] = useState(null);
  const [loading, setLoading] = useState(isSupabaseConfigured);

  const loadProfile = useCallback(async (sessionUser) => {
    if (!isSupabaseConfigured || !supabase || !sessionUser) {
      setAuthUser(null);
      setProfile(null);
      return;
    }

    setAuthUser(sessionUser);
    const { data, error } = await supabase
      .from('profiles')
      .select('id, username, display_name, role, dept, title, employee_no, created_at')
      .eq('id', sessionUser.id)
      .single();

    if (error) {
      setProfile(null);
      return;
    }
    setProfile(data);
  }, []);

  useEffect(() => {
    if (!isSupabaseConfigured || !supabase) {
      setLoading(false);
      return undefined;
    }

    let active = true;
    supabase.auth.getSession().then(async ({ data }) => {
      if (!active) return;
      await loadProfile(data.session?.user ?? null);
      if (active) setLoading(false);
    });

    const { data: subscriptionData } = supabase.auth.onAuthStateChange((_event, session) => {
      setLoading(true);
      window.setTimeout(async () => {
        if (!active) return;
        await loadProfile(session?.user ?? null);
        if (active) setLoading(false);
      }, 0);
    });

    return () => {
      active = false;
      subscriptionData.subscription.unsubscribe();
    };
  }, [loadProfile]);

  const register = useCallback(async (username, password) => {
    if (!isSupabaseConfigured || !supabase) return unavailableResult();
    const normalized = normalizeUsername(username);
    if (!USERNAME_PATTERN.test(normalized)) {
      return { data: null, error: new Error('用户名需为 3-32 位字母、数字、下划线或短横线。') };
    }
    if (String(password || '').length < 6) {
      return { data: null, error: new Error('密码至少需要 6 位。') };
    }
    return supabase.auth.signUp({
      email: authEmail(normalized),
      password,
      options: { data: { display_name: normalized } },
    });
  }, []);

  const login = useCallback(async (username, password) => {
    if (!isSupabaseConfigured || !supabase) return unavailableResult();
    const normalized = normalizeUsername(username);
    if (!normalized || !password) {
      return { data: null, error: new Error('请输入用户名和密码。') };
    }
    return supabase.auth.signInWithPassword({
      email: authEmail(normalized),
      password,
    });
  }, []);

  const logout = useCallback(async () => {
    if (!isSupabaseConfigured || !supabase) return unavailableResult();
    return supabase.auth.signOut();
  }, []);

  const user = useMemo(() => {
    if (!authUser) return null;
    return {
      id: authUser.id,
      username: profile?.username ?? authUser.email?.split('@')[0] ?? '',
      display_name: profile?.display_name ?? profile?.username ?? '',
      dept: profile?.dept ?? '',
      title: profile?.title ?? '',
      employee_no: profile?.employee_no ?? '',
      role: profile?.role ?? 'user',
      joinedAt: profile?.created_at ? profile.created_at.slice(0, 10) : '',
    };
  }, [authUser, profile]);

  // 资料保存成功后重拉 profiles，让 user 携带最新的 dept / title / employee_no。
  const refreshProfile = useCallback(async () => {
    await loadProfile(authUser);
  }, [loadProfile, authUser]);

  const value = useMemo(
    () => ({ user, loading, register, login, logout, refreshProfile, isSupabaseConfigured }),
    [user, loading, register, login, logout, refreshProfile]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

/** 返回当前真实登录态；必须在 AuthProvider 内使用。 */
export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) throw new Error('useAuth 必须在 AuthProvider 内部使用');
  return context;
}
