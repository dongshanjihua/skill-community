import React from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { useApp } from '../state/AppContext.jsx';
import { IconDots, IconHome, IconPlus, IconSearch, IconUser } from './Icons.jsx';

const TABS = [
  { path: '/', label: '首页', Icon: IconHome },
  { path: '/discover', label: '发现', Icon: IconSearch },
  { path: '/publish', label: '发布', Icon: IconPlus, primary: true },
  { path: '/profile', label: '我的', Icon: IconUser },
  { path: '__more', label: '更多', Icon: IconDots },
];

export default function BottomNav() {
  const { dispatch } = useApp();
  const navigate = useNavigate();
  const location = useLocation();

  const handleClick = (tab) => {
    if (tab.path === '__more') {
      dispatch({ type: 'SET_MORE_OPEN', open: true });
      return;
    }
    navigate(tab.path);
  };
  const isActive = (path) => path === '/'
    ? location.pathname === '/'
    : location.pathname.startsWith(path) || (path === '/discover' && location.pathname.startsWith('/post/'));

  return (
    <nav className="fixed inset-x-0 bottom-0 z-30 px-3 pb-3 lg:hidden">
      <div className="glass-deep mx-auto flex max-w-md items-center justify-between rounded-m32 px-2 py-2">
        {TABS.map((tab) => {
          const active = isActive(tab.path);
          if (tab.primary) {
            return (
              <button key={tab.path} type="button" onClick={() => handleClick(tab)} aria-label="发布分享" className="flex cursor-pointer flex-col items-center gap-1 border-0 bg-transparent px-2">
                <span className="flex h-11 w-11 items-center justify-center rounded-full text-white" style={{ background: 'linear-gradient(135deg,#7AAEC0 0%,#5EC7D9 100%)', boxShadow: '0 8px 20px rgba(94,199,217,0.36)' }}><tab.Icon size={22} /></span>
              </button>
            );
          }
          return (
            <button key={tab.path} type="button" onClick={() => handleClick(tab)} aria-label={tab.label} className="flex flex-1 cursor-pointer flex-col items-center gap-1 border-0 bg-transparent px-1 py-1" style={{ color: active ? '#2F6274' : '#3D6E7F' }}>
              <tab.Icon size={20} /><span className="text-[12px]" style={{ fontWeight: active ? 700 : 500 }}>{tab.label}</span>
              <span className="h-[3px] w-4 rounded-full" style={{ background: active ? '#7AAEC0' : 'transparent' }} />
            </button>
          );
        })}
      </div>
    </nav>
  );
}
