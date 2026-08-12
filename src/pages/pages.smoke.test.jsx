/**
 * 页面渲染冒烟测试（v2.4 REQ-V24-01 重写）
 * ------------------------------------------------------------
 * 从「旧 view prop + SSR」改为「MemoryRouter + AppLayout 按当前 URL 路由语义冒烟」：
 * 用 react-dom/server renderToString（node 环境，无需 jsdom）渲染真实布局，
 * 断言各路由初始帧的关键文本；受保护页通过注入 admin 登录态（mock useAuth）渲染。
 * 隔离后端：mock supabaseClient（seed 兜底、无网络）。
 */
import { describe, it, expect, vi } from 'vitest';
import React from 'react';
import { renderToString } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import { ThemeProvider, StyledEngineProvider } from '@mui/material/styles';
import { AppLayout } from '../App.jsx';
import { moodTheme } from '../theme/moodTheme.js';
import { AppProvider } from '../state/AppContext.jsx';

const { mockUser } = vi.hoisted(() => ({
  mockUser: {
    id: 'u-e2e',
    username: 'e2e_tester',
    display_name: '测试员',
    dept: '科技部',
    title: '工程师',
    employee_no: '',
    role: 'admin',
    joinedAt: '2026-01-01',
  },
}));

// 后端隔离：seed 兜底，不发起真实网络请求
vi.mock('../lib/supabaseClient.js', () => ({ isSupabaseConfigured: false, supabase: null }));
// 注入登录态（admin）：受保护页（/publish /profile /admin）依赖 useAuth().user
vi.mock('../lib/useAuth.jsx', () => ({
  AuthProvider: ({ children }) => children,
  useAuth: () => ({
    user: mockUser,
    loading: false,
    register: async () => ({}),
    login: async () => ({}),
    logout: async () => {},
    refreshProfile: async () => {},
    isSupabaseConfigured: true, // 让 RequireAuth/RequireAdmin 放行受保护页；数据层仍走 seed（supabaseClient mock false）
  }),
}));

/** 渲染指定路径的 AppLayout（MemoryRouter 提供路由上下文） */
function renderAt(path) {
  return renderToString(
    <StyledEngineProvider injectFirst>
      <ThemeProvider theme={moodTheme}>
        <MemoryRouter initialEntries={[path]}>
          <AppProvider initialOverrides={{ auth: { isLoggedIn: true, role: 'admin' } }}>
            <AppLayout />
          </AppProvider>
        </MemoryRouter>
      </ThemeProvider>
    </StyledEngineProvider>
  );
}

describe('页面渲染冒烟（MemoryRouter + 当前路由）', () => {
  it('/ 首页：品牌区 + 分类墙 + 侧栏 Top10 + v2.6 入口说明 + Footer + 侧栏无安全提示', () => {
    const html = renderAt('/');
    expect(html).toContain('Skill 内享');
    expect(html).toContain('按分类逛一逛');
    expect(html).toContain('今日 Skill Top 10');
    expect(html).toContain('本周精选');
    // v2.6 REQ-V26-09：侧栏不再有安全提示
    expect(html).not.toContain('安全与边界提示');
    // v2.6 REQ-V26-09：Footer 含安全说明
    expect(html).toContain('社区安全与边界说明');
    // v2.6 REQ-V26-10：入口说明文案
    expect(html).toContain('人工精选');
    expect(html).toContain('综合评分与阅读量');
    expect(html).not.toContain('undefined undefined');
  });

  it('/discover 发现页：搜索区 + 分类筛选 + v2.6 placeholder', () => {
    const html = renderAt('/discover');
    expect(html).toContain('发现 · 找到能直接用的东西');
    // v2.6 REQ-V26-10：搜索框入口定位说明
    expect(html).toContain('按分类/关键词搜索与筛选');
  });

  it('/login 登录页：无 Footer 和 BottomNav', () => {
    const html = renderAt('/login');
    expect(html).toContain('欢迎来到 Skill 内享');
    expect(html).toContain('使用用户名与密码登录');
    // v2.6 REQ-V26-09：登录页不渲染 Footer/BottomNav
    expect(html).not.toContain('社区安全与边界说明');
  });

  it('/publish 发布页：2 步式顶栏 + 返回', () => {
    const html = renderAt('/publish');
    expect(html).toContain('发布分享');
    expect(html).toContain('返回');
    expect(html).toContain('选择发布类型');
    expect(html).toContain('系统将自动记录');
  });

  it('/profile 个人主页：编辑资料入口 + 我的发布 tab', () => {
    const html = renderAt('/profile');
    expect(html).toContain('编辑资料');
    expect(html).toContain('我的发布');
  });

  it('/admin 管理后台：管理员（注入 admin）可看到审核队列', () => {
    const html = renderAt('/admin');
    expect(html).toContain('管理后台');
    expect(html).not.toContain('你没有管理后台的访问权限');
  });

  it('/post/p01 详情页：加载期出骨架屏（SSR 不跑 effect），渲染链路不报错', () => {
    const html = renderAt('/post/p01');
    expect(html).toContain('MuiSkeleton');
    expect(html).not.toContain('undefined undefined');
  });

  it('未知路径回落到首页，不白屏', () => {
    const html = renderAt('/this-does-not-exist');
    expect(html).toContain('Skill 内享');
  });

  // ---- v2.6 专项冒烟 ----
  it('v2.6 REQ-V26-11：BottomNav 5 个 tab 均有 aria-label', () => {
    const html = renderAt('/');
    expect(html).toContain('aria-label="首页"');
    expect(html).toContain('aria-label="发现"');
    expect(html).toContain('aria-label="发布分享"');
    expect(html).toContain('aria-label="我的"');
    expect(html).toContain('aria-label="更多"');
  });

  it('v2.6 REQ-V26-12：TopNav Logo 含 aria-label="回到首页"', () => {
    const html = renderAt('/');
    expect(html).toContain('aria-label="回到首页"');
  });

  it('v2.6 REQ-V26-03：PublishPage 步数 2 步，顶栏仅有返回+标题无发布按钮', () => {
    const html = renderAt('/publish');
    expect(html).toContain('发布分享');
    expect(html).toContain('选择发布类型');
    expect(html).toContain('填写并确认');
    // 不应有3步
    expect(html).not.toContain('3. 确认');
  });

  it('v2.6 REQ-V26-04：ProfilePage 含「我的发布」tab 标签', () => {
    const html = renderAt('/profile');
    // 筛选条在 loading 完成后渲染；SSR 下 loading=true，仅断言 tab label 存在
    expect(html).toContain('我的发布');
    expect(html).toContain('编辑资料');
    expect(html).toContain('内容状态说明');
  });

  it('v2.6 REQ-V26-10：首页入口说明文案', () => {
    const html = renderAt('/');
    // 精选 desc
    expect(html).toContain('综合评分与阅读量');
    // 最新 desc
    expect(html).toContain('按发布时间排列');
  });
});
