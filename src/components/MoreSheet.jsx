import React from 'react';
import Dialog from '@mui/material/Dialog';
import DialogContent from '@mui/material/DialogContent';
import DialogTitle from '@mui/material/DialogTitle';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../lib/useAuth.jsx';
import { useApp } from '../state/AppContext.jsx';
import { IconArrowRight, IconLogin, IconLogout, IconShield } from './Icons.jsx';

export default function MoreSheet() {
  const { state, dispatch } = useApp();
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const close = () => dispatch({ type: 'SET_MORE_OPEN', open: false });

  const go = (path) => {
    close();
    navigate(path);
  };

  const handleAuth = async () => {
    close();
    if (user) {
      await logout();
      navigate('/');
    } else {
      navigate('/login');
    }
  };

  return (
    <Dialog open={state.moreOpen} onClose={close} fullWidth maxWidth="xs">
      <DialogTitle sx={{ fontWeight: 700, pb: 1 }}>更多入口</DialogTitle>
      <DialogContent sx={{ pb: 3 }}>
        <div className="flex flex-col gap-2.5">
          {user?.role === 'admin' ? (
            <button type="button" onClick={() => go('/admin')} className="glass-thin flex cursor-pointer items-center gap-3 rounded-m16 border-0 px-3.5 py-3 text-left">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-m12" style={{ background: 'rgba(122,174,192,0.18)', color: '#2F6274' }}><IconShield size={20} /></span>
              <span className="min-w-0 flex-1"><span className="ink block text-sm font-semibold">管理后台</span><span className="sub block text-[12px] leading-5">审核队列 / 敏感词 / 审计日志 / 通知</span></span>
              <IconArrowRight size={18} />
            </button>
          ) : null}
          <button type="button" onClick={handleAuth} className="glass-thin flex cursor-pointer items-center gap-3 rounded-m16 border-0 px-3.5 py-3 text-left">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-m12" style={{ background: 'rgba(122,174,192,0.22)', color: '#2F6274' }}>{user ? <IconLogout size={20} /> : <IconLogin size={20} />}</span>
            <span className="min-w-0 flex-1"><span className="ink block text-sm font-semibold">{user ? '退出登录' : '登录 / 注册'}</span><span className="sub block text-[12px] leading-5">{user ? `当前账号：${user.display_name || user.username}` : '使用用户名和密码进入社区'}</span></span>
            <IconArrowRight size={18} />
          </button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
