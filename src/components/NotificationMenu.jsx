import React, { useState } from 'react';
import Badge from '@mui/material/Badge';
import IconButton from '@mui/material/IconButton';
import Popover from '@mui/material/Popover';
import Tooltip from '@mui/material/Tooltip';
import { useNavigate } from 'react-router-dom';
import { IconBell, IconInbox } from './Icons.jsx';
import { useApp } from '../state/AppContext.jsx';
import { markNotificationRead, markAllNotificationsRead } from '../data/repository.js';
import { friendlyMessage } from '../utils/friendlyError.js';

/**
 * 普通用户通知入口（v2.5 REQ-V25-06）。
 * ------------------------------------------------------------
 * 顶部铃铛 + 未读角标（沿用 state.notifications 未读数）；点击展开 MUI Popover 下拉：
 *   - 单条点击 → 真库先 markNotificationRead(id) 成功再 dispatch READ_NOTIFICATION；
 *     离线演示态直接 dispatch；
 *   - 「全部已读」→ markAllNotificationsRead() + dispatch READ_ALL_NOTIFICATIONS；
 *   - 未读高亮为青色（REQ-09 暖金收敛），空态「暂无通知」。
 * RLS 已保证仅返回本人相关行（管理员广播行对普通用户不可见）。
 */
export default function NotificationMenu() {
  const { state, dispatch, isSupabaseConfigured, showToast } = useApp();
  const navigate = useNavigate();
  const [anchorEl, setAnchorEl] = useState(null);
  const open = Boolean(anchorEl);
  const unread = state.notifications.filter((n) => n.unread).length;

  const handleOpen = (event) => setAnchorEl(event.currentTarget);
  const handleClose = () => setAnchorEl(null);

  // v2.6 REQ-V26-05：通知点击 → 标已读 + 跳帖子（有 relatedPostId 时）+ 关闭 Popover
  const handleMarkRead = async (n) => {
    if (!isSupabaseConfigured) {
      dispatch({ type: 'READ_NOTIFICATION', id: n.id });
      if (n.relatedPostId) {
        navigate('/post/' + n.relatedPostId);
        handleClose();
      }
      return;
    }
    const res = await markNotificationRead(n.id);
    if (!res.ok) {
      console.warn('[NotificationMenu] markNotificationRead 失败：', res.error);
      showToast(friendlyMessage(res.error), 'error');
      return;
    }
    dispatch({ type: 'READ_NOTIFICATION', id: n.id });
    if (n.relatedPostId) {
      navigate('/post/' + n.relatedPostId);
      handleClose();
    }
  };

  const handleMarkAllRead = async () => {
    if (!isSupabaseConfigured) {
      dispatch({ type: 'READ_ALL_NOTIFICATIONS' });
      return;
    }
    const res = await markAllNotificationsRead();
    if (!res.ok) {
      console.warn('[NotificationMenu] markAllNotificationsRead 失败：', res.error);
      showToast(friendlyMessage(res.error), 'error');
      return;
    }
    dispatch({ type: 'READ_ALL_NOTIFICATIONS' });
  };

  return (
    <>
      <Tooltip title="通知">
        <IconButton size="small" onClick={handleOpen} sx={{ color: '#3D6E7F' }} aria-label="通知">
          <Badge badgeContent={unread} color="secondary" max={9}><IconBell size={19} /></Badge>
        </IconButton>
      </Tooltip>

      <Popover
        open={open}
        anchorEl={anchorEl}
        onClose={handleClose}
        anchorOrigin={{ vertical: 'bottom', horizontal: 'right' }}
        transformOrigin={{ vertical: 'top', horizontal: 'right' }}
        slotProps={{ paper: { sx: { borderRadius: '16px', mt: 1, boxShadow: '0 16px 40px rgba(31,31,31,0.16)' } } }}
      >
        <div className="w-[320px] max-w-[calc(100vw-2rem)]">
          <div
            className="flex items-center justify-between gap-2 border-0 border-b border-solid px-4 py-2.5"
            style={{ borderColor: 'rgba(122,174,192,0.24)' }}
          >
            <span className="ink flex items-center gap-1.5 text-sm font-bold">
              <IconBell size={16} /> 通知
            </span>
            {unread > 0 ? (
              <button
                type="button"
                onClick={handleMarkAllRead}
                className="cursor-pointer border-0 bg-transparent text-[13px] font-medium"
                style={{ color: '#3D6E7F' }}
              >
                全部已读
              </button>
            ) : null}
          </div>

          <div className="max-h-[320px] overflow-y-auto">
            {state.notifications.length === 0 ? (
              <p className="sub m-0 px-4 py-8 text-center text-[13px]">暂无通知</p>
            ) : (
              state.notifications.map((n) => (
                <button
                  key={n.id}
                  type="button"
                  onClick={() => handleMarkRead(n)}
                  className="block w-full cursor-pointer border-0 px-4 py-3 text-left transition-colors"
                  style={{
                    background: n.unread ? 'rgba(122,174,192,0.18)' : 'transparent',
                    borderBottom: '1px solid rgba(122,174,192,0.12)',
                  }}
                >
                  <div className="flex items-center gap-2">
                    <span style={{ color: '#3D6E7F', display: 'flex' }}>
                      <IconInbox size={15} />
                    </span>
                    <span className="ink min-w-0 flex-1 truncate text-[13px] font-semibold">{n.title}</span>
                    {n.unread ? (
                      <span
                        className="h-2 w-2 shrink-0 rounded-full"
                        style={{ background: '#7AAEC0' }}
                        aria-label="未读"
                      />
                    ) : null}
                  </div>
                  {n.desc ? <p className="sub m-0 mt-1 line-clamp-2 text-[13px] leading-5">{n.desc}</p> : null}
                  {n.at ? <p className="sub m-0 mt-1 text-[12px]">{n.at}</p> : null}
                </button>
              ))
            )}
          </div>
        </div>
      </Popover>
    </>
  );
}
