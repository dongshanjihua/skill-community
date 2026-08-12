import React, { useState } from 'react';
import Tabs from '@mui/material/Tabs';
import Tab from '@mui/material/Tab';
import Button from '@mui/material/Button';
import GlassPanel from '../components/GlassPanel.jsx';
import PostCard from '../components/PostCard.jsx';
import EmptyState from '../components/EmptyState.jsx';
import ProfileEditDialog from '../components/ProfileEditDialog.jsx';
import StatusChip, { Tag } from '../components/StatusChip.jsx';
import RatingStars from '../components/RatingStars.jsx';
import { SkeletonCardGrid } from '../components/LoadingBlock.jsx';
import { IconStar, IconArrowRight, IconUser } from '../components/Icons.jsx';
import { useApp } from '../state/AppContext.jsx';
import { useAuth } from '../lib/useAuth.jsx';
import { deleteDraft, withdrawPost, republishPost, removeUploadedFiles, clearAcquireFile } from '../data/repository.js';
import { useSimulatedLoading } from '../hooks/useSimulatedLoading.js';
import { shortDate } from '../utils/format.js';
import { friendlyMessage } from '../utils/friendlyError.js';

const TABS = [
  { key: 'posts', label: '我的发布' },
  { key: 'favorites', label: '收藏' },
  { key: 'reviews', label: '评价' },
  { key: 'ratings', label: '评分' },
  { key: 'drafts', label: '草稿' },
  { key: 'withdrawn', label: '已撤回' },
];

export default function ProfilePage() {
  const { state, dispatch, navigate, openPost, isSupabaseConfigured, showToast } = useApp();
  const { user: authUser } = useAuth();
  const [tab, setTab] = useState('posts');
  const [editOpen, setEditOpen] = useState(false);
  const loading = useSimulatedLoading(480, `profile-${tab}`);
  // v2.6 REQ-V26-04：状态筛选条（仅「我的发布」tab 显示）
  const [postFilter, setPostFilter] = useState('all');

  // 真库模式优先展示 useAuth 真实身份；离线演示态回落 state.user（seed 张三）。
  // useAuth.user 只有 display_name/username，统一归一化出 name 供头像与帖子归属使用。
  const me = authUser
    ? { ...authUser, name: authUser.display_name || authUser.username || '' }
    : state.user;

  // v2.2：草稿/撤回/重提真写。真库先调 repository（deleteDraft / RPC withdraw/republish）
  // 成功再 dispatch；失败 toast + 本地不动；离线演示态走原 reducer 路径。
  const handleDeleteDraft = async (draftId) => {
    if (!isSupabaseConfigured) {
      dispatch({ type: 'DELETE_DRAFT', draftId });
      return;
    }
    const res = await deleteDraft(draftId);
    if (!res.ok) {
      console.warn('[ProfilePage] deleteDraft 失败：', res.error);
      showToast(friendlyMessage(res.error), 'error');
      return;
    }
    dispatch({ type: 'DELETE_DRAFT', draftId });
  };

  // v2.6 REQ-V26-07：撤回 → clearAcquireFile 成功才 dispatch + removeUploadedFiles best-effort；
  // clearAcquireFile 失败 → 不 dispatch WITHDRAW_POST + toast 告警
  const handleWithdraw = async (postId) => {
    if (!isSupabaseConfigured) {
      dispatch({ type: 'WITHDRAW_POST', postId });
      return;
    }
    const res = await withdrawPost(postId);
    if (!res.ok) {
      console.warn('[ProfilePage] withdrawPost 失败：', res.error);
      showToast(friendlyMessage(res.error), 'error');
      return;
    }
    // v2.4：撤回成功后清理 Skill 文件（files/ 删除 + acquire.file 置空；media 保留留档）
    const target = state.posts.find((p) => p.id === postId);
    const file = target?.acquire?.file;
    if (file) {
      const clearRes = await clearAcquireFile(postId);
      if (!clearRes.ok) {
        // v2.6：clearAcquireFile 失败 → 不 dispatch + toast 告警
        console.warn('[ProfilePage] clearAcquireFile 失败：', clearRes.error);
        showToast('撤回成功，但 Skill 文件清理失败，请联系管理员手动处理', 'warning');
        return; // 不 dispatch WITHDRAW_POST，刷新后从真库恢复准确状态
      }
      // removeUploadedFiles best-effort（失败不阻断）
      removeUploadedFiles([file.storagePath || file.url]);
    }
    dispatch({ type: 'WITHDRAW_POST', postId });
    showToast('已撤回，Skill 文件已移除，内容留档', 'success');
  };

  const handleRepublish = async (postId) => {
    if (!isSupabaseConfigured) {
      dispatch({ type: 'REPUBLISH_POST', postId });
      return;
    }
    const res = await republishPost(postId);
    if (!res.ok) {
      console.warn('[ProfilePage] republishPost 失败：', res.error);
      showToast(friendlyMessage(res.error), 'error');
      return;
    }
    dispatch({ type: 'REPUBLISH_POST', postId });
  };
  const myPosts = state.posts.filter((p) => p.author.name === me.name && p.status !== 'removed');

  // v2.6 REQ-V26-04：状态筛选计数
  const statusCounts = {
    all: myPosts.length,
    'pending-review': myPosts.filter((p) => p.status === 'pending-review').length,
    normal: myPosts.filter((p) => p.status === 'normal').length,
    rejected: myPosts.filter((p) => p.status === 'rejected').length,
    'taken-down': myPosts.filter((p) => p.status === 'taken-down').length,
  };
  const FILTER_OPTIONS = [
    { key: 'all', label: '全部' },
    { key: 'pending-review', label: '审核中' },
    { key: 'normal', label: '已通过' },
    { key: 'rejected', label: '已拒绝' },
    { key: 'taken-down', label: '已下架' },
    { key: 'removed', label: '已撤回' },
  ];

  const filteredMyPosts = postFilter === 'all'
    ? myPosts
    : postFilter === 'removed'
      ? state.posts.filter((p) => p.author.name === me.name && p.status === 'removed')
      : myPosts.filter((p) => p.status === postFilter);

  // 已撤回的独立列表保留给 tab===withdrawn 使用
  const withdrawn = state.posts.filter((p) => p.author.name === me.name && p.status === 'removed');
  const favoritePosts = state.favorites
    .map((id) => state.posts.find((p) => p.id === id))
    .filter(Boolean);
  const ratedPosts = Object.keys(state.ratings)
    .map((id) => ({ post: state.posts.find((p) => p.id === id), value: state.ratings[id] }))
    .filter((x) => x.post);

  const commentCount = (id) => (state.comments[id] || []).length;

  const counts = {
    posts: myPosts.length,
    favorites: favoritePosts.length,
    reviews: state.reviews.length,
    ratings: ratedPosts.length,
    drafts: state.drafts.length,
    withdrawn: withdrawn.length,
  };

  const renderPostGrid = (list, withActions = false) => (
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
      {list.map((p) => (
        <div key={p.id} className="flex flex-col gap-2">
          <PostCard
            post={p}
            onOpen={openPost}
            commentCount={commentCount(p.id)}
            favorited={state.favorites.includes(p.id)}
          />
          {withActions ? (
            <div className="flex flex-wrap gap-2">
              {p.status === 'normal' || p.status === 'pending-review' ? (
                <Button
                  size="small"
                  variant="outlined"
                  color="primary"
                  onClick={() => handleWithdraw(p.id)}
                >
                  撤回
                </Button>
              ) : null}
              {p.status === 'rejected' || p.status === 'taken-down' ? (
                <Button
                  size="small"
                  variant="outlined"
                  color="primary"
                  onClick={() => handleRepublish(p.id)}
                >
                  整改后重新提交
                </Button>
              ) : null}
            </div>
          ) : null}
        </div>
      ))}
    </div>
  );

  const renderTabContent = () => {
    if (loading) return <SkeletonCardGrid count={3} />;

    if (tab === 'posts') {
      return (
        <div className="flex flex-col gap-4">
          {/* v2.6 REQ-V26-04：状态筛选条 */}
          <div className="flex flex-wrap gap-2">
            {FILTER_OPTIONS.map((f) => {
              const active = postFilter === f.key;
              const cnt = f.key === 'removed' ? withdrawn.length : (statusCounts[f.key] ?? 0);
              return (
                <button
                  key={f.key}
                  type="button"
                  onClick={() => setPostFilter(f.key)}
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
                  {f.label} {cnt}
                </button>
              );
            })}
          </div>
          {filteredMyPosts.length ? (
            renderPostGrid(filteredMyPosts, true)
          ) : (
            <EmptyState
              icon="📮"
              title={postFilter === 'pending-review' ? '没有正在审核的内容，去发布一条吧' : postFilter === 'rejected' ? '没有被拒绝的内容' : postFilter === 'taken-down' ? '没有被下架的内容' : postFilter === 'removed' ? '没有已撤回的内容' : '你还没有发布过内容'}
              desc={postFilter === 'all' ? '把手头那个用了很久的小脚本分享出来，可能就帮到了隔壁部门。' : ''}
              actionText={postFilter === 'all' ? '去发布' : undefined}
              onAction={postFilter === 'all' ? () => navigate('publish') : undefined}
            />
          )}
        </div>
      );
    }

    if (tab === 'favorites') {
      return favoritePosts.length ? (
        renderPostGrid(favoritePosts)
      ) : (
        <EmptyState
          icon="🔖"
          title="收藏夹还是空的"
          desc="在详情页点一下「收藏」，之后就能在这里快速找回。这是典型的空数据状态。"
          actionText="去发现页逛逛"
          onAction={() => navigate('discover')}
        />
      );
    }

    if (tab === 'reviews') {
      return state.reviews.length ? (
        <div className="flex flex-col gap-3">
          {state.reviews.map((r) => (
            <GlassPanel key={r.id} radius={20} className="p-4 sm:p-5">
              <div className="flex flex-wrap items-center gap-2">
                <span className="ink text-sm font-semibold">{r.postTitle}</span>
                {r.rating ? (
                  <span className="flex items-center gap-1 text-[12px]" style={{ color: '#B08337' }}>
                    <IconStar size={13} filled /> {r.rating}
                  </span>
                ) : null}
                <span className="sub ml-auto text-[12px]">{r.at}</span>
              </div>
              <p className="sub mb-0 mt-2 text-[15px] leading-7">{r.content}</p>
              <Button
                size="small"
                endIcon={<IconArrowRight size={15} />}
                sx={{ mt: 1, color: '#3D6E7F' }}
                onClick={() => openPost(r.postId)}
              >
                查看原文
              </Button>
            </GlassPanel>
          ))}
        </div>
      ) : (
        <EmptyState icon="💬" title="还没有写过评价" desc="用完顺手写一句，作者会很受用。" />
      );
    }

    if (tab === 'ratings') {
      return ratedPosts.length ? (
        <div className="flex flex-col gap-3">
          {ratedPosts.map(({ post, value }) => (
            <GlassPanel key={post.id} radius={20} className="flex flex-wrap items-center gap-3 p-4 sm:p-5">
              <div className="min-w-0 flex-1">
                <p className="ink m-0 truncate text-sm font-semibold">{post.title}</p>
                <p className="sub m-0 mt-1 text-xs">
                  {post.category} · {post.author.dept}-{post.author.name}
                </p>
              </div>
              <RatingStars value={value} readOnly size={17} />
              <span className="sub text-sm">你给了 {value} 星</span>
              <Button size="small" sx={{ color: '#3D6E7F' }} onClick={() => openPost(post.id)}>
                查看
              </Button>
            </GlassPanel>
          ))}
        </div>
      ) : (
        <EmptyState icon="⭐" title="还没有给任何内容打分" desc="打分会影响社区排序，是最轻量的贡献方式。" />
      );
    }

    if (tab === 'drafts') {
      return state.drafts.length ? (
        <div className="flex flex-col gap-3">
          {state.drafts.map((d) => (
            <GlassPanel key={d.id} radius={20} className="flex flex-wrap items-center gap-3 p-4 sm:p-5">
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <p className="ink m-0 text-sm font-semibold">{d.title}</p>
                  <Tag tone="muted" size="xs">
                    {d.type === 'skill' ? '技能' : '经验'}
                  </Tag>
                  <Tag tone="cyan" size="xs">
                    {d.category}
                  </Tag>
                </div>
                <p className="sub m-0 mt-1 text-xs">
                  {d.words} 字 · 更新于 {d.updatedAt}
                </p>
              </div>
              <Button size="small" variant="outlined" color="primary" onClick={() => navigate('publish')}>
                继续写
              </Button>
              <Button
                size="small"
                sx={{ color: '#96382A' }}
                onClick={() => handleDeleteDraft(d.id)}
              >
                删除
              </Button>
            </GlassPanel>
          ))}
        </div>
      ) : (
        <EmptyState icon="📝" title="没有草稿" desc="发布页点「存为草稿」，写一半也不会丢。" />
      );
    }

    return withdrawn.length ? (
      renderPostGrid(withdrawn, true)
    ) : (
      <EmptyState icon="↩️" title="没有已撤回的内容" desc="撤回后的内容会保留在这里，随时可以重新提交。" />
    );
  };

  return (
    <div className="fade-up flex flex-col gap-5">
      {/* 个人信息 */}
      <GlassPanel radius={28} className="p-6 sm:p-8">
        <div className="flex flex-wrap items-center gap-4">
          <div
            className="flex h-16 w-16 items-center justify-center rounded-full text-2xl font-bold text-white"
            style={{ background: 'linear-gradient(135deg,#7AAEC0 0%,#5EC7D9 100%)' }}
          >
            {me.name.slice(0, 1)}
          </div>
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="ink m-0 text-xl font-bold">{me.name}</h1>
              {me.dept ? (
                <Tag tone="cyan" size="xs">
                  {me.dept}
                </Tag>
              ) : null}
              <Tag tone={me.role === 'admin' ? 'cyan' : 'muted'} size="xs">
                {me.role === 'admin' ? '管理员' : '普通用户'}
              </Tag>
            </div>
            <p className="sub m-0 mt-1.5 text-sm">
              {[me.title, me.employee_no ? `工号 ${me.employee_no}` : '', me.joinedAt ? `加入于 ${me.joinedAt}` : '']
                .filter(Boolean)
                .join(' · ') || '—'}
            </p>
          </div>
          <Button
            variant="outlined"
            color="primary"
            startIcon={<IconUser size={17} />}
            onClick={() => setEditOpen(true)}
          >
            编辑资料
          </Button>
        </div>

        {/* 部门为空引导（REQ-P1-02：完善部门信息，联动参与部门统计可信度） */}
        {!me.dept ? (
          <div
            className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-m16 px-4 py-3"
            style={{ background: 'rgba(122,174,192,0.18)', border: '1px solid rgba(122,174,192,0.42)' }}
          >
            <div className="min-w-0">
              <p className="m-0 text-[13px] font-bold" style={{ color: '#2F6274' }}>
                完善部门信息
              </p>
              <p className="sub m-0 mt-0.5 text-[12px] leading-5">
                补充部门后，发布内容会自动带上准确的作者部门，参与部门统计才可信。
              </p>
            </div>
            <Button size="small" variant="outlined" color="primary" onClick={() => setEditOpen(true)}>
              去完善
            </Button>
          </div>
        ) : null}

        <div className="mt-6 grid grid-cols-3 gap-3 sm:grid-cols-6">
          {TABS.map((t) => (
            <button
              key={t.key}
              type="button"
              onClick={() => setTab(t.key)}
              className="cursor-pointer rounded-m16 border-0 px-2 py-3 text-center transition-all"
              style={{
                background: tab === t.key ? 'rgba(122,174,192,0.22)' : 'rgba(255,255,255,0.55)',
                boxShadow:
                  tab === t.key
                    ? 'inset 0 0 0 1px rgba(122,174,192,0.5)'
                    : 'inset 0 0 0 1px rgba(255,255,255,0.6)',
              }}
            >
              <p className="ink m-0 text-lg font-bold">{counts[t.key]}</p>
              <p className="sub m-0 mt-0.5 text-[12px]">{t.label}</p>
            </button>
          ))}
        </div>
      </GlassPanel>

      {/* Tab 内容 */}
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
          {TABS.map((t) => (
            <Tab key={t.key} value={t.key} label={`${t.label}（${counts[t.key]}）`} />
          ))}
        </Tabs>

        {renderTabContent()}
      </GlassPanel>

      {/* 状态说明 */}
      <GlassPanel radius={24} className="p-5 sm:p-6">
        <p className="ink m-0 mb-3 text-sm font-semibold">内容状态说明</p>
        <div className="flex flex-wrap gap-2.5">
          {['normal', 'pending-review', 'rejected', 'removed', 'taken-down'].map((s) => (
            <div
              key={s}
              className="flex items-center gap-2 rounded-full px-3 py-1.5"
              style={{ background: 'rgba(255,255,255,0.55)' }}
            >
              <StatusChip status={s} size="xs" />
            </div>
          ))}
        </div>
      </GlassPanel>

      {/* 编辑资料弹窗（REQ-P1-02） */}
      <ProfileEditDialog open={editOpen} user={me} onClose={() => setEditOpen(false)} />
    </div>
  );
}
