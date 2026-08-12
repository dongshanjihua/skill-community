import React, { useState } from 'react';
import Tabs from '@mui/material/Tabs';
import Tab from '@mui/material/Tab';
import Button from '@mui/material/Button';
import TextField from '@mui/material/TextField';
import Chip from '@mui/material/Chip';
import Alert from '@mui/material/Alert';
import Dialog from '@mui/material/Dialog';
import DialogTitle from '@mui/material/DialogTitle';
import DialogContent from '@mui/material/DialogContent';
import DialogActions from '@mui/material/DialogActions';
import GlassPanel from '../components/GlassPanel.jsx';
import EmptyState from '../components/EmptyState.jsx';
import StatusChip, { Tag } from '../components/StatusChip.jsx';
import { InlineSpinner } from '../components/LoadingBlock.jsx';
import { IconShield, IconCheck, IconClose, IconList, IconBell, IconInbox } from '../components/Icons.jsx';
import { useApp } from '../state/AppContext.jsx';
import {
  moderatePost,
  deletePost,
  markNotificationRead,
  markAllNotificationsRead,
  addSensitiveWord,
  removeSensitiveWord,
} from '../data/repository.js';
import { useSimulatedLoading } from '../hooks/useSimulatedLoading.js';
import { shortDate } from '../utils/format.js';
import { friendlyMessage } from '../utils/friendlyError.js';

const QUEUE_FILTERS = [
  { key: 'pending-review', label: '待审' },
  { key: 'approved', label: '已通过' },
  { key: 'rejected', label: '已拒绝' },
  { key: 'taken-down', label: '已下架' },
];

function PostRow({ post, children }) {
  return (
    <div
      className="flex flex-wrap items-start gap-3 rounded-m20 p-4"
      style={{ background: 'rgba(255,255,255,0.58)', border: '1px solid rgba(255,255,255,0.6)' }}
    >
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-2">
          <p className="ink m-0 text-sm font-semibold">{post.title}</p>
          <StatusChip status={post.status} size="xs" />
          <Tag tone="cyan" size="xs">
            {post.category}
          </Tag>
          <Tag tone="muted" size="xs">
            {post.type === 'skill' ? '技能' : '经验'}
          </Tag>
        </div>
        <p className="sub m-0 mt-1.5 text-xs">
          {post.author.dept}-{post.author.name} · 提交于 {post.createdAt}
        </p>
        <p className="sub m-0 mt-2 line-clamp-2 text-[13px] leading-6">{post.summary}</p>
        {post.rejectReason ? (
          <p className="m-0 mt-2 text-[12px]" style={{ color: '#96382A' }}>
            处理说明：{post.rejectReason}
          </p>
        ) : null}
      </div>
      <div className="flex shrink-0 flex-wrap gap-2">{children}</div>
    </div>
  );
}

export default function AdminPage() {
  const { state, dispatch, navigate, setRole, openPost, isSupabaseConfigured, showToast } = useApp();
  const [tab, setTab] = useState('queue');
  const [queueFilter, setQueueFilter] = useState('pending-review');
  const [newWord, setNewWord] = useState('');
  const [rejectTarget, setRejectTarget] = useState(null);
  const [rejectReason, setRejectReason] = useState('');
  const [processingId, setProcessingId] = useState(null); // v2.2：审核处理中禁用态
  // v2.5 REQ-V25-07：删除确认弹窗（四态统一；normal 原因必填，非 normal 可选预填）
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleteReason, setDeleteReason] = useState('');
  const loading = useSimulatedLoading(460, `admin-${tab}-${queueFilter}`);

  const isAdmin = state.auth.role === 'admin';

  if (!isAdmin) {
    return (
      <GlassPanel radius={28} className="fade-up p-6 sm:p-8">
        <div className="flex flex-col items-center gap-4 py-8 text-center">
          <span
            className="flex h-16 w-16 items-center justify-center rounded-full"
            style={{ background: 'rgba(122,174,192,0.24)', color: '#2F6274' }}
          >
            <IconShield size={30} />
          </span>
          <h1 className="ink m-0 text-xl font-bold">你没有管理后台的访问权限</h1>
          <p className="sub m-0 max-w-md text-sm leading-6">
            当前身份为「普通用户」。管理后台仅对社区管理员开放，这里演示的是权限差异态。
          </p>
          <div className="flex flex-wrap justify-center gap-3">
            <Button variant="contained" color="primary" onClick={() => isSupabaseConfigured ? navigate('login') : setRole('admin')}>
              {isSupabaseConfigured ? '去登录' : '切换为管理员（演示）'}
            </Button>
            <Button variant="outlined" color="primary" onClick={() => navigate('home')}>
              返回首页
            </Button>
          </div>
        </div>
      </GlassPanel>
    );
  }

  const queueList = state.posts.filter((p) => {
    if (queueFilter === 'pending-review') return p.status === 'pending-review';
    if (queueFilter === 'approved') return p.reviewResult === 'approved' && p.status === 'normal';
    if (queueFilter === 'rejected') return p.status === 'rejected';
    return p.status === 'taken-down';
  });

  const counts = {
    'pending-review': state.posts.filter((p) => p.status === 'pending-review').length,
    approved: state.posts.filter((p) => p.reviewResult === 'approved' && p.status === 'normal').length,
    rejected: state.posts.filter((p) => p.status === 'rejected').length,
    'taken-down': state.posts.filter((p) => p.status === 'taken-down').length,
  };

  const unread = state.notifications.filter((n) => n.unread).length;

  // v2.2：审核真写。真库模式先调 moderatePost（posts/audit/notif 三表）成功再 dispatch 局部 MODERATE；
  // 离线演示态走原 reducer 路径；processingId 禁用防重复提交。
  const handleModerate = async (post, action, reason = '') => {
    if (!post) return;
    setProcessingId(post.id);
    try {
      if (!isSupabaseConfigured) {
        dispatch({ type: 'MODERATE', postId: post.id, action, reason });
        return;
      }
      const res = await moderatePost(post.id, action, reason);
      if (!res.ok) {
        console.warn('[AdminPage] moderatePost 失败：', res.error);
        showToast(friendlyMessage(res.error), 'error');
        return; // 本地不动，保留现场
      }
      // v2.6 REQ-V26-08：审计写入失败时不 dispatch MODERATE，toast 指引刷新
      if (res.warn) {
        showToast('审核已生效，但审计记录写入失败，请刷新页面后核对', 'warning');
        return;
      }
      dispatch({ type: 'MODERATE', postId: post.id, action, reason });
    } finally {
      setProcessingId(null);
    }
  };

  const confirmReject = async () => {
    if (!rejectTarget) return;
    await handleModerate(rejectTarget, 'reject', rejectReason.trim() || '内容不符合社区规范。');
    setRejectTarget(null);
    setRejectReason('');
  };

  // v2.5 REQ-V25-07：四态统一删除确认。normal 原因必填（校验不过只 toast 不执行），
  // 非 normal 原因可选（打开时预填「管理员彻底删除」）。
  // 真库：deletePost（RPC 事务删行 + 审计 + storage best-effort）成功再 dispatch DELETE_POST（携带 warn）；
  // 失败只 toast、本地不动。离线演示态直接 dispatch DELETE_POST。
  const handleDelete = async () => {
    if (!deleteTarget) return;
    const reason = deleteReason.trim();
    if (deleteTarget.status === 'normal' && !reason) {
      showToast('删除已上架内容必须填写原因', 'error');
      return;
    }
    setProcessingId(deleteTarget.id);
    try {
      if (!isSupabaseConfigured) {
        dispatch({ type: 'DELETE_POST', postId: deleteTarget.id, reason });
        setDeleteTarget(null);
        setDeleteReason('');
        return;
      }
      const res = await deletePost(deleteTarget.id, reason);
      if (!res.ok) {
        showToast('删除失败：' + (res.error ? friendlyMessage(res.error) : '未知错误'), 'error');
        return; // 本地不动，保留现场
      }
      // 成功：reducer DELETE_POST 统一出 toast（warn 时 severity=warning 并提示文件清理失败）
      dispatch({ type: 'DELETE_POST', postId: deleteTarget.id, reason, warn: res.warn });
      setDeleteTarget(null);
      setDeleteReason('');
    } finally {
      setProcessingId(null);
    }
  };

  const openDeleteDialog = (post) => {
    setDeleteTarget(post);
    setDeleteReason(post.status === 'normal' ? '' : '管理员彻底删除');
  };

  // v2.2：通知已读真写。真库先调 mark* 成功再 dispatch；离线演示态走原 reducer 路径。
  const handleMarkAllRead = async () => {
    if (!isSupabaseConfigured) {
      dispatch({ type: 'READ_ALL_NOTIFICATIONS' });
      return;
    }
    const res = await markAllNotificationsRead();
    if (!res.ok) {
      console.warn('[AdminPage] markAllNotificationsRead 失败：', res.error);
      showToast(friendlyMessage(res.error), 'error');
      return;
    }
    dispatch({ type: 'READ_ALL_NOTIFICATIONS' });
  };

  // v2.6 REQ-V26-05：通知点击 → 标已读 + 跳帖子（有 relatedPostId 时）
  const handleMarkRead = async (id) => {
    const n = state.notifications.find((x) => x.id === id);
    if (!isSupabaseConfigured) {
      dispatch({ type: 'READ_NOTIFICATION', id });
      if (n?.relatedPostId) navigate('/post/' + n.relatedPostId);
      return;
    }
    const res = await markNotificationRead(id);
    if (!res.ok) {
      console.warn('[AdminPage] markNotificationRead 失败：', res.error);
      showToast(friendlyMessage(res.error), 'error');
      return;
    }
    dispatch({ type: 'READ_NOTIFICATION', id });
    if (n?.relatedPostId) navigate('/post/' + n.relatedPostId);
  };

  // v2.3：敏感词增删真写（sensitive_words + 审计）。真库先调 repository 成功再 dispatch；
  // 失败 toast 本地不动；重复词（unique 冲突）由 repository 转「已在词库中」。
  const handleAddWord = async () => {
    const w = newWord.trim();
    if (!w) return;
    if (!isSupabaseConfigured) {
      dispatch({ type: 'ADD_SENSITIVE_WORD', word: w });
      setNewWord('');
      return;
    }
    const res = await addSensitiveWord(w);
    if (!res.ok) {
      showToast(res.error || '操作失败，未写入服务器', 'error');
      return;
    }
    dispatch({ type: 'ADD_SENSITIVE_WORD', word: w });
    setNewWord('');
  };

  const handleRemoveWord = async (w) => {
    if (!isSupabaseConfigured) {
      dispatch({ type: 'REMOVE_SENSITIVE_WORD', word: w });
      return;
    }
    const res = await removeSensitiveWord(w);
    if (!res.ok) {
      showToast(res.error || '操作失败，未写入服务器', 'error');
      return;
    }
    dispatch({ type: 'REMOVE_SENSITIVE_WORD', word: w });
  };

  return (
    <div className="fade-up flex flex-col gap-5">
      <GlassPanel radius={28} className="p-6 sm:p-8">
        <div className="flex flex-wrap items-center gap-3">
          <span
            className="flex h-12 w-12 items-center justify-center rounded-m16"
            style={{ background: 'rgba(122,174,192,0.2)', color: '#2F6274' }}
          >
            <IconShield size={24} />
          </span>
          <div className="min-w-0 flex-1">
            <h1 className="ink m-0 text-xl font-bold sm:text-2xl">管理后台</h1>
            <p className="sub m-0 mt-1.5 text-sm">
              当前身份：{state.user.name} · 社区管理员
              {isSupabaseConfigured
                ? '。所有审核操作会写入真库审计日志。'
                : '（演示授予）。所有操作仅改变本地状态。'}
            </p>
          </div>
          {!isSupabaseConfigured && (
            <Button variant="outlined" color="primary" onClick={() => setRole('user')}>
              切回普通用户
            </Button>
          )}
        </div>

        <div className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-4">
          {QUEUE_FILTERS.map((f) => (
            <div
              key={f.key}
              className="rounded-m16 px-4 py-3"
              style={{ background: 'rgba(255,255,255,0.55)', border: '1px solid rgba(255,255,255,0.6)' }}
            >
              <p className="ink m-0 text-xl font-bold">{counts[f.key]}</p>
              <p className="sub m-0 mt-0.5 text-xs">{f.label}</p>
            </div>
          ))}
        </div>
      </GlassPanel>

      <GlassPanel radius={28} className="p-5 sm:p-6">
        <Tabs
          value={tab}
          onChange={(_, v) => setTab(v)}
          variant="scrollable"
          scrollButtons="auto"
          sx={{
            mb: 3,
            '& .MuiTabs-indicator': { backgroundColor: '#7AAEC0', height: 3, borderRadius: 3 },
            '& .MuiTab-root': { color: '#3D6E7F' },
            '& .Mui-selected': { color: '#2F6274 !important' },
          }}
        >
          <Tab value="queue" label={`审核队列（${counts['pending-review']}）`} />
          <Tab value="words" label={`敏感词库（${state.sensitiveWords.length}）`} />
          <Tab value="audit" label={`审计日志（${state.auditLog.length}）`} />
          <Tab value="notice" label={`通知（${unread}）`} />
        </Tabs>

        {loading ? (
          <InlineSpinner text="正在加载后台数据…" />
        ) : tab === 'queue' ? (
          <div className="flex flex-col gap-4">
            <div className="flex flex-wrap gap-2">
              {QUEUE_FILTERS.map((f) => {
                const active = queueFilter === f.key;
                return (
                  <button
                    key={f.key}
                    type="button"
                    onClick={() => setQueueFilter(f.key)}
                    className="cursor-pointer rounded-full border-0 px-3.5 py-1.5 text-[13px] transition-all"
                    style={{
                      background: active ? 'rgba(122,174,192,0.26)' : 'rgba(255,255,255,0.56)',
                      color: active ? '#2F6274' : '#3D6E7F',
                      fontWeight: active ? 700 : 500,
                      boxShadow: active
                        ? 'inset 0 0 0 1px rgba(122,174,192,0.55)'
                        : 'inset 0 0 0 1px rgba(255,255,255,0.6)',
                    }}
                  >
                    {f.label} {counts[f.key]}
                  </button>
                );
              })}
            </div>

            {queueList.length === 0 ? (
              <EmptyState
                compact
                icon="✅"
                title={queueFilter === 'pending-review' ? '待审队列已清空' : '该分组下没有内容'}
                desc={
                  queueFilter === 'pending-review'
                    ? '所有提交都处理完了。可以去发布页提交一条新内容，再回来体验审核流程。'
                    : '切换上方分组查看其它状态的内容。'
                }
              />
            ) : (
              <div className="flex flex-col gap-3">
                {queueList.map((p) => (
                  <PostRow key={p.id} post={p}>
                    <Button size="small" sx={{ color: '#3D6E7F' }} onClick={() => openPost(p.id)}>
                      查看
                    </Button>
                    {p.status === 'pending-review' ? (
                      <>
                        <Button
                          size="small"
                          variant="contained"
                          color="primary"
                          startIcon={<IconCheck size={16} />}
                          disabled={processingId === p.id}
                          onClick={() => handleModerate(p, 'approve')}
                        >
                          {processingId === p.id ? '处理中…' : '通过'}
                        </Button>
                        <Button
                          size="small"
                          variant="outlined"
                          color="error"
                          startIcon={<IconClose size={16} />}
                          disabled={processingId === p.id}
                          onClick={() => {
                            setRejectTarget(p);
                            setRejectReason('');
                          }}
                        >
                          拒绝
                        </Button>
                      </>
                    ) : null}
                    {p.status === 'normal' ? (
                      <Button
                        size="small"
                        variant="outlined"
                        color="error"
                        disabled={processingId === p.id}
                        onClick={() => handleModerate(p, 'takedown', '管理员在内容管理中执行下架')}
                      >
                        {processingId === p.id ? '处理中…' : '下架'}
                      </Button>
                    ) : null}
                    {p.status === 'taken-down' || p.status === 'rejected' ? (
                      <Button
                        size="small"
                        variant="outlined"
                        color="primary"
                        disabled={processingId === p.id}
                        onClick={() => handleModerate(p, 'approve', '管理员复核后恢复上架')}
                      >
                        {processingId === p.id ? '处理中…' : '恢复上架'}
                      </Button>
                    ) : null}
                    {/* v2.5 REQ-V25-07：四态统一「删除」入口（normal 原因必填，其余可选） */}
                    <Button
                      size="small"
                      variant="outlined"
                      color="error"
                      disabled={processingId === p.id}
                      onClick={() => openDeleteDialog(p)}
                    >
                      删除
                    </Button>
                  </PostRow>
                ))}
              </div>
            )}
          </div>
        ) : tab === 'words' ? (
          <div className="flex flex-col gap-4">
            <Alert severity="info" sx={{ borderRadius: '16px' }}>
              发布页会用这份词库做实时检测，命中即拦截提交。演示态下修改立即生效。
            </Alert>

            <div className="flex flex-wrap gap-2">
              {state.sensitiveWords.map((w) => (
                <Chip
                  key={w}
                  label={w}
                  onDelete={() => handleRemoveWord(w)}
                  sx={{
                    background: 'rgba(210,112,95,0.14)',
                    color: '#96382A',
                    border: '1px solid rgba(210,112,95,0.36)',
                  }}
                />
              ))}
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <TextField
                size="small"
                placeholder="输入要新增的敏感词"
                value={newWord}
                onChange={(e) => setNewWord(e.target.value)}
                sx={{ minWidth: 240 }}
              />
              <Button
                variant="contained"
                color="primary"
                onClick={handleAddWord}
              >
                新增词条
              </Button>
            </div>
          </div>
        ) : tab === 'audit' ? (
          <div className="flex flex-col gap-3">
            <div className="mb-1 flex items-center gap-2">
              <span style={{ color: '#3D6E7F', display: 'flex' }}>
                <IconList size={18} />
              </span>
              <p className="sub m-0 text-sm">所有审核动作留痕，倒序展示，最新在最上面。</p>
            </div>
            {state.auditLog.map((log) => (
              <div
                key={log.id}
                className="flex flex-wrap items-center gap-3 rounded-m16 px-4 py-3"
                style={{ background: 'rgba(255,255,255,0.55)', border: '1px solid rgba(255,255,255,0.6)' }}
              >
                <Tag
                  tone={
                    log.action === '通过'
                      ? 'success'
                      : log.action === '拒绝' || log.action === '下架'
                      ? 'danger'
                      : 'muted'
                  }
                  size="xs"
                >
                  {log.action}
                </Tag>
                <span className="ink min-w-0 flex-1 truncate text-sm">{log.target}</span>
                <span className="sub text-xs">{log.actor}</span>
                <span className="sub text-xs">{log.at}</span>
                <p className="sub m-0 w-full text-xs leading-5">{log.note}</p>
              </div>
            ))}
          </div>
        ) : (
          <div className="flex flex-col gap-3">
            <div className="mb-1 flex flex-wrap items-center gap-3">
              <span className="sub flex items-center gap-2 text-sm">
                <IconBell size={18} /> 未读 {unread} 条
              </span>
              <Button size="small" sx={{ color: '#3D6E7F' }} onClick={handleMarkAllRead}>
                全部标记已读
              </Button>
            </div>
            {state.notifications.length === 0 ? (
              <EmptyState compact icon="🔔" title="暂无通知" desc="有新的待审内容或举报时会出现在这里。" />
            ) : (
              state.notifications.map((n) => (
                <button
                  key={n.id}
                  type="button"
                  onClick={() => handleMarkRead(n.id)}
                  className="cursor-pointer rounded-m16 border-0 px-4 py-3 text-left"
                  style={{
                    background: n.unread ? 'rgba(122,174,192,0.18)' : 'rgba(255,255,255,0.55)',
                    boxShadow: 'inset 0 0 0 1px rgba(255,255,255,0.6)',
                  }}
                >
                  <div className="flex flex-wrap items-center gap-2">
                    <span style={{ color: '#3D6E7F', display: 'flex' }}>
                      <IconInbox size={16} />
                    </span>
                    <span className="ink text-sm font-semibold">{n.title}</span>
                    {n.unread ? (
                      <Tag tone="cyan" size="xs">
                        未读
                      </Tag>
                    ) : null}
                    <span className="sub ml-auto text-[12px]">{n.at}</span>
                  </div>
                  <p className="sub m-0 mt-1.5 text-[13px] leading-6">{n.desc}</p>
                </button>
              ))
            )}
          </div>
        )}
      </GlassPanel>

      {/* 拒绝理由弹窗 */}
      <Dialog open={Boolean(rejectTarget)} onClose={() => setRejectTarget(null)} fullWidth maxWidth="sm">
        <DialogTitle sx={{ fontWeight: 700 }}>填写拒绝理由</DialogTitle>
        <DialogContent>
          <p className="sub m-0 mb-4 text-sm leading-6">
            内容：{rejectTarget ? rejectTarget.title : ''}
          </p>
          <TextField
            fullWidth
            multiline
            minRows={3}
            placeholder="说明拒绝原因，作者可据此整改后重新提交"
            value={rejectReason}
            onChange={(e) => setRejectReason(e.target.value)}
          />
        </DialogContent>
        <DialogActions sx={{ px: 3, pb: 2.5 }}>
          <Button onClick={() => setRejectTarget(null)} sx={{ color: '#3D6E7F' }}>
            取消
          </Button>
          <Button variant="contained" color="error" onClick={confirmReject}>
            确认拒绝
          </Button>
        </DialogActions>
      </Dialog>

      {/* v2.5 REQ-V25-07：删除确认弹窗（四态统一；normal 原因必填，非 normal 可选） */}
      <Dialog open={Boolean(deleteTarget)} onClose={() => setDeleteTarget(null)} fullWidth maxWidth="sm">
        <DialogTitle sx={{ fontWeight: 700 }}>确认删除内容</DialogTitle>
        <DialogContent>
          <p className="sub m-0 mb-4 text-sm leading-6">
            内容：{deleteTarget ? deleteTarget.title : ''}
          </p>
          <Alert severity="error" sx={{ mb: 3, borderRadius: '16px' }}>
            删除后不可恢复，评论 / 评分 / 收藏 / 关联文件将一并清除。
          </Alert>
          <TextField
            fullWidth
            multiline
            minRows={3}
            label={deleteTarget?.status === 'normal' ? '删除原因 *' : '删除原因（可选）'}
            placeholder={
              deleteTarget?.status === 'normal'
                ? '删除已上架内容必须填写原因'
                : '选填，默认「管理员彻底删除」'
            }
            value={deleteReason}
            onChange={(e) => setDeleteReason(e.target.value)}
            error={Boolean(deleteTarget && deleteTarget.status === 'normal' && !deleteReason.trim())}
            helperText={
              deleteTarget?.status === 'normal'
                ? deleteReason.trim()
                  ? '原因会写入审计日志，作为删除留痕'
                  : '删除已上架内容必须填写原因'
                : '原因会写入审计日志，作为删除留痕'
            }
          />
        </DialogContent>
        <DialogActions sx={{ px: 3, pb: 2.5 }}>
          <Button onClick={() => setDeleteTarget(null)} sx={{ color: '#3D6E7F' }}>
            取消
          </Button>
          <Button variant="contained" color="error" onClick={handleDelete}>
            确认删除
          </Button>
        </DialogActions>
      </Dialog>
    </div>
  );
}
