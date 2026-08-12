import React from 'react';
import Button from '@mui/material/Button';
import GlassPanel from '../components/GlassPanel.jsx';
import SectionTitle from '../components/SectionTitle.jsx';
import PostCard from '../components/PostCard.jsx';
import HomeSidebar from '../components/HomeSidebar.jsx';
import EmptyState from '../components/EmptyState.jsx';
import { SkeletonCardGrid } from '../components/LoadingBlock.jsx';
import { Tag } from '../components/StatusChip.jsx';
import { IconSearch, IconSpark, IconArrowRight } from '../components/Icons.jsx';
import { useApp, visiblePosts } from '../state/AppContext.jsx';
import {
  selectFeaturedPosts,
  selectLatestPosts,
} from '../state/selectors.js';
import { useSimulatedLoading } from '../hooks/useSimulatedLoading.js';
import { CATEGORIES, CATEGORY_META } from '../data/constants.js';
import { useNavigate } from 'react-router-dom';

export default function HomePage() {
  const { state, dispatch } = useApp();
  const navigate = useNavigate();
  const openPost = (postId) => navigate(`/post/${postId}`);
  const loading = useSimulatedLoading(560, 'home');

  const list = visiblePosts(state);
  // REQ-P1-01：真库触发器强制 hot=false，精选不再依赖 p.hot，改按 hotScore 取 normal Top3；
  // 参与部门数与榜单均来自真实 state.posts（空时展示 EmptyState）。
  const featuredPosts = selectFeaturedPosts(state);
  const latestPosts = selectLatestPosts(state);
  const myPending = list.filter((p) => p.status === 'pending-review');

  const goCategory = (category) => {
    dispatch({ type: 'SET_SEARCH', patch: { category, keyword: '' } });
    navigate('/discover');
  };

  const commentCount = (id) => (state.comments[id] || []).length;

  return (
    // 桌面（≥1024px）左右双栏：左信息流自适应，右侧栏固定 360px 且可独立滚动；
    // 移动 / 平板（<1024px）自动回落为单栏，侧栏排在信息流下方。
    <div className="fade-up flex flex-col gap-7 lg:flex-row lg:items-start lg:gap-8">
      <div className="flex min-w-0 flex-1 flex-col gap-8">
        {/* 品牌区（v2.5 REQ-V25-10：压缩为单行横幅，去 4 统计卡/大段文案，首屏见内容） */}
        <GlassPanel radius={28} className="relative overflow-hidden px-5 py-4 sm:px-6">
          <div
            className="pointer-events-none absolute -right-16 -top-20 h-56 w-56 rounded-full"
            style={{
              backgroundImage:
                'radial-gradient(circle, rgba(122,174,192,0.34) 0%, rgba(122,174,192,0) 70%)',
            }}
          />
          <div className="relative flex flex-wrap items-center gap-x-4 gap-y-2">
            <div className="flex items-center gap-2.5">
              <span
                className="flex h-9 w-9 items-center justify-center rounded-m12 text-base font-bold text-white"
                style={{ background: 'linear-gradient(135deg,#7AAEC0 0%,#5EC7D9 100%)' }}
              >
                享
              </span>
              <h1 className="ink m-0 text-lg font-bold sm:text-xl">Skill 内享</h1>
            </div>
            {/* v2.5 REQ-V25-01：演示 Tag 改「内部社区」，tone gold → cyan（REQ-09） */}
            <Tag tone="cyan">内部社区</Tag>
            <p className="sub m-0 min-w-0 flex-1 basis-56 text-[13px] leading-5">
              把各部门的工具、脚本与经验，沉淀成可检索、可复用、可评价的公共资产。
            </p>
            <Button
              variant="contained"
              color="primary"
              size="small"
              startIcon={<IconSearch size={16} />}
              onClick={() => navigate('discover')}
            >
              去发现好用的 Skill
            </Button>
          </div>
        </GlassPanel>

        {/* 分类导航 */}
        <section>
          <SectionTitle
            title="按分类逛一逛"
            desc="点击分类直接进入发现页，已自动带上筛选条件"
            extra={
              <Button
                size="small"
                endIcon={<IconArrowRight size={16} />}
                onClick={() => navigate('discover')}
                sx={{ color: '#3D6E7F' }}
              >
                全部内容
              </Button>
            }
          />
          <div className="flex flex-wrap gap-2.5">
            {CATEGORIES.map((c) => {
              const meta = CATEGORY_META[c];
              const CategoryIcon = meta.icon;
              const count = state.posts.filter((p) => p.category === c && p.status === 'normal').length;
              return (
                <button
                  key={c}
                  type="button"
                  onClick={() => goCategory(c)}
                  className="glass-thin glass-hover flex cursor-pointer items-center gap-2 rounded-full border-0 px-4 py-2.5 text-sm"
                  style={{ color: '#2F6274' }}
                >
                  <span className="flex items-center"><CategoryIcon size={16} /></span>
                  <span className="font-semibold">{c}</span>
                  <span className="sub text-xs">{count}</span>
                </button>
              );
            })}
          </div>
        </section>

        {/* 我的待审提示 */}
        {myPending.length > 0 ? (
          <GlassPanel
            radius={20}
            className="flex flex-wrap items-center justify-between gap-3 px-5 py-4"
            style={{ background: 'rgba(122,174,192,0.20)' }}
          >
            <div>
              <p className="ink m-0 text-sm font-semibold">
                你有 {myPending.length} 条内容正在审核中
              </p>
              <p className="sub m-0 mt-1 text-xs">
                审核期间仅你本人可见，通过后会自动出现在全员信息流里。
              </p>
            </div>
            <Button size="small" variant="outlined" color="primary" onClick={() => navigate('/profile')}>
              查看我的发布
            </Button>
          </GlassPanel>
        ) : null}

        {/* 精选 */}
        <section>
          <SectionTitle
            icon={<IconSpark size={20} />}
            title="本周精选"
            desc="人工精选 · 综合评分与阅读量"
          />
          {loading ? (
            <SkeletonCardGrid count={3} />
          ) : featuredPosts.length === 0 ? (
            <GlassPanel radius={24}>
              <EmptyState
                compact
                icon="🏆"
                title="本周精选还空着"
                desc="第一条通过审核的内容，就会出现在这里。"
              />
            </GlassPanel>
          ) : (
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              {featuredPosts.map((p) => (
                <PostCard
                  key={p.id}
                  post={p}
                  onOpen={openPost}
                  commentCount={commentCount(p.id)}
                  favorited={state.favorites.includes(p.id)}
                />
              ))}
            </div>
          )}
        </section>

        {/* 信息流 */}
        <section>
          <SectionTitle
            title="最新沉淀"
            desc="按发布时间排列 · 最新分享最先看到"
            extra={
              <Button
                size="small"
                endIcon={<IconArrowRight size={16} />}
                onClick={() => navigate('discover')}
                sx={{ color: '#3D6E7F' }}
              >
                查看更多
              </Button>
            }
          />
          {loading ? (
            <SkeletonCardGrid count={6} />
          ) : latestPosts.length === 0 ? (
            <GlassPanel radius={24}>
              <EmptyState
                compact
                icon="🌊"
                title="还没有内容沉淀"
                desc="把身边的好用工具或经验分享出来，让社区从第一条开始。"
                actionText="去发布"
                onAction={() => navigate('/publish')}
              />
            </GlassPanel>
          ) : (
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              {latestPosts.map((p) => (
                <PostCard
                  key={p.id}
                  post={p}
                  onOpen={openPost}
                  commentCount={commentCount(p.id)}
                  favorited={state.favorites.includes(p.id)}
                  ownerNote={
                    p.status === 'pending-review' ? '审核中 · 当前仅你本人可见' : ''
                  }
                />
              ))}
            </div>
          )}
        </section>

        {/* 定位说明 */}
        <GlassPanel radius={24} className="p-6 sm:p-7">
          <SectionTitle
            title="社区做什么，不做什么"
            desc="边界清晰，才好推广"
          />
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            <div
              className="rounded-m20 p-5"
              style={{ background: 'rgba(122,174,192,0.14)', border: '1px solid rgba(122,174,192,0.3)' }}
            >
              <p className="ink m-0 text-sm font-bold">我们做</p>
              <ul className="sub m-0 mt-2.5 space-y-1.5 pl-5 text-[13px] leading-6">
                <li>内容沉淀：技能与经验统一收口，可检索</li>
                <li>质量筛选：评分、收藏、评论形成自然排序</li>
                <li>获取导航：给出仓库链接、下载入口与导入指引</li>
                <li>合规兜底：敏感词拦截 + 人工审核 + 审计留痕</li>
              </ul>
            </div>
            <div
              className="rounded-m20 p-5"
              style={{ background: 'rgba(61,110,127,0.10)', border: '1px solid rgba(61,110,127,0.24)' }}
            >
              <p className="ink m-0 text-sm font-bold">我们不做</p>
              <ul className="sub m-0 mt-2.5 space-y-1.5 pl-5 text-[13px] leading-6">
                <li>不托管、不安装、不代为运行任何 Skill</li>
                <li>不接管任何业务系统账号与数据权限</li>
                <li>不替代既有的技术文档平台与工单流程</li>
                <li>不承诺内容的生产可用性，使用者自行评估</li>
              </ul>
            </div>
          </div>
        </GlassPanel>
      </div>

      {/* 右侧栏：桌面固定 360px 吸顶可滚动，移动端顺排在信息流下方 */}
      <aside className="w-full shrink-0 lg:sticky lg:top-4 lg:max-h-[calc(100vh-2rem)] lg:w-[360px] lg:overflow-y-auto lg:pr-1">
        <HomeSidebar />
      </aside>
    </div>
  );
}
