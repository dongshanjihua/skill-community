import React from 'react';
import Badge from '@mui/material/Badge';
import Button from '@mui/material/Button';
import IconButton from '@mui/material/IconButton';
import Tooltip from '@mui/material/Tooltip';
import { useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../lib/useAuth.jsx';
import { useApp } from '../state/AppContext.jsx';
import {
  IconBell,
  IconHome,
  IconLogin,
  IconLogout,
  IconPlus,
  IconSearch,
  IconShield,
  IconUser,
} from './Icons.jsx';
import { Tag } from './StatusChip.jsx';
import NotificationMenu from './NotificationMenu.jsx';

export const NAV_ITEMS = [
  { path: '/', label: '首页', Icon: IconHome },
  { path: '/discover', label: '发现', Icon: IconSearch },
  { path: '/publish', label: '发布', Icon: IconPlus },
  { path: '/profile', label: '我的', Icon: IconUser },
  { path: '/admin', label: '管理台', Icon: IconShield, adminOnly: true },
];

/** 权限门（REQ-P0-01）：「管理台」入口只对管理员可见，普通用户桌面端不渲染。 */
export function visibleNavItems(user) {
  return NAV_ITEMS.filter((item) => !item.adminOnly || user?.role === 'admin');
}

/**
 * 右侧动作按钮（发布 / 我的）：复用中间导航胶囊样式（图标+文字、圆角、
 * active 高亮），lg 以下隐藏文字只留图标，适配窄屏；「发布」的 + 图标样式保留。
 */
function ActionNavButton({ item, active, onClick }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={item.label}
      className="flex shrink-0 cursor-pointer items-center justify-center gap-1.5 rounded-full border-0 px-2.5 py-2 text-[13px] font-medium transition-all lg:px-3"
      style={{
        background: active ? 'rgba(122,174,192,0.20)' : 'transparent',
        color: '#2F6274',
        boxShadow: active ? 'inset 0 0 0 1px rgba(122,174,192,0.45)' : 'none',
      }}
    >
      <item.Icon size={16} />
      <span className="hidden lg:inline">{item.label}</span>
    </button>
  );
}

export default function TopNav() {
  const { state } = useApp();
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const unread = state.notifications.filter((item) => item.unread).length;
  const navItems = visibleNavItems(user);
  // 中间导航只保留：首页 / 发现 / 管理台；「发布」「我的」移到右侧用户区。
  const centerItems = navItems.filter((item) => item.path !== '/publish' && item.path !== '/profile');
  // 「发布」「我的」常驻右侧（未登录也显示，点击后由 RequireAuth 引导登录）。
  const actionItems = NAV_ITEMS.filter((item) => item.path === '/publish' || item.path === '/profile');
  const isActive = (path) => path === '/'
    ? location.pathname === '/'
    : location.pathname.startsWith(path) || (path === '/discover' && location.pathname.startsWith('/post/'));

  const handleLogout = async () => {
    await logout();
    navigate('/', { replace: true });
  };

  return (
    <header className="sticky top-0 z-30 px-3 pt-3 sm:px-5 sm:pt-4" style={{ backgroundColor: '#e3f4f8' }}>
      <div className="glass-deep mx-auto flex max-w-shell items-center gap-3 rounded-m24 px-3 py-2.5 sm:px-5">
        <button type="button" onClick={() => navigate('/')} aria-label="回到首页" className="flex shrink-0 cursor-pointer items-center gap-2.5 border-0 bg-transparent p-0">
          <span className="flex h-9 w-9 items-center justify-center rounded-m12 text-base font-bold text-white" style={{ background: 'linear-gradient(135deg,#7AAEC0 0%,#5EC7D9 100%)' }}>享</span>
          <span className="hidden flex-col items-start leading-tight sm:flex">
            <span className="ink text-[15px] font-bold">Skill 内享</span>
            <span className="sub text-[12px]">AI / 工具技能社区</span>
          </span>
        </button>

        <nav className="ml-2 hidden flex-1 items-center gap-1 lg:flex">
          {centerItems.map((item) => (
            <button
              key={item.path}
              type="button"
              onClick={() => navigate(item.path)}
              className="flex cursor-pointer items-center gap-1.5 rounded-full border-0 px-3 py-2 text-[13px] font-medium transition-all"
              style={{
                background: isActive(item.path) ? 'rgba(122,174,192,0.20)' : 'transparent',
                color: '#2F6274',
                boxShadow: isActive(item.path) ? 'inset 0 0 0 1px rgba(122,174,192,0.45)' : 'none',
              }}
            >
              <item.Icon size={16} />{item.label}
            </button>
          ))}
        </nav>

        <div className="flex flex-1 items-center justify-end gap-2 lg:flex-none">
          {/* v2.5 REQ-V25-02：移动端（<lg）顶部右侧只留 登录/退出 + 通知，
              发布/我的 交还底部导航（BottomNav 已常驻移动端）；仅桌面渲染 actionItems */}
          <div className="hidden items-center gap-2 lg:flex">
            {actionItems.map((item) => (
              <ActionNavButton
                key={item.path}
                item={item}
                active={isActive(item.path)}
                onClick={() => navigate(item.path)}
              />
            ))}
          </div>
          {user ? (
            <>
              {/* v2.5 REQ-V25-09：管理员标签 gold → cyan */}
              <Tag tone="cyan" size="xs">{user.role === 'admin' ? '管理员' : '普通用户'}</Tag>
              {/* v2.5 REQ-V25-06：铃铛对所有登录用户渲染 —— 管理员跳管理台，普通用户展开下拉 */}
              {user.role === 'admin' ? (
                <Tooltip title="管理通知">
                  <IconButton size="small" onClick={() => navigate('/admin')} sx={{ color: '#3D6E7F' }}>
                    <Badge badgeContent={unread} color="secondary" max={9}><IconBell size={19} /></Badge>
                  </IconButton>
                </Tooltip>
              ) : (
                <NotificationMenu />
              )}
              <Tooltip title="退出登录"><IconButton size="small" onClick={handleLogout} sx={{ color: '#3D6E7F' }}><IconLogout size={19} /></IconButton></Tooltip>
            </>
          ) : (
            <Button size="small" variant="contained" startIcon={<IconLogin size={16} />} onClick={() => navigate('/login')}>登录</Button>
          )}
        </div>
      </div>
    </header>
  );
}
