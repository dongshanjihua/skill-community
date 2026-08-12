import React, { useState } from 'react';
import GlassPanel from './GlassPanel.jsx';
import EmptyState from './EmptyState.jsx';
import { Tag } from './StatusChip.jsx';
import { IconSpark, IconStar, IconFilter, IconArrowRight, IconDots } from './Icons.jsx';
import { useNavigate } from 'react-router-dom';
import { useApp } from '../state/AppContext.jsx';
import { selectTopPosts, selectRecommendedPosts } from '../state/selectors.js';
import { HOME_TAGS } from '../data/constants.js';

/**
 * 侧栏 Top10 / 推荐项均携带真实 postId，点击统一走 openPost 进详情页。
 * REQ-P1-01：榜单数据从 state.posts 实时计算（selectors），不再 import seed 假数据；
 * 真库为空时展示 EmptyState，不渲染假数据、不空白。
 * v2.5 REQ-V25-11：默认只渲染 ① Top10 + ② 推荐，③ 热门标签 折进「更多」。
 * v2.6 REQ-V26-09：侧栏移除「安全与边界提示」卡片（移至全局 Footer）。
 */

/** 侧栏卡片统一的标题区 */
function CardHead({ icon, title, desc, extra }) {
  return (
    <div className="mb-3.5 flex items-start justify-between gap-2">
      <div className="min-w-0">
        <h3 className="ink m-0 flex items-center gap-1.5 text-[15px] font-bold">
          {icon ? <span className="text-mood-cyan">{icon}</span> : null}
          {title}
        </h3>
        {desc ? <p className="sub m-0 mt-1.5 text-[13px] leading-5">{desc}</p> : null}
      </div>
      {extra ? <div className="shrink-0">{extra}</div> : null}
    </div>
  );
}

const rankStyle = (rank) =>
  rank <= 3
    ? { background: 'linear-gradient(135deg,#F0C28A 0%,#F5D6AC 100%)', color: '#7A4E12' }
    : { background: 'rgba(122,174,192,0.18)', color: '#2F6274' };

/** 侧栏内可点击的行：hover 有浅玻璃底，不做位移，避免打断阅读节奏 */
function Row({ onClick, ariaLabel, children }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={ariaLabel}
      className="flex w-full cursor-pointer items-center gap-2.5 rounded-m12 border-0 bg-transparent px-2.5 py-2 text-left transition-colors duration-200 hover:bg-white/70"
      style={{ fontFamily: 'inherit' }}
    >
      {children}
    </button>
  );
}

export default function HomeSidebar() {
  const { state } = useApp();
  const navigate = useNavigate();
  const openPost = (postId) => navigate(`/post/${postId}`);
  // v2.5 REQ-V25-11：热门标签折叠进「更多」（v2.6：安全提示已移到 Footer）
  const [moreOpen, setMoreOpen] = useState(false);

  const top10 = selectTopPosts(state);
  const recommended = selectRecommendedPosts(state);

  return (
    <div className="flex flex-col gap-5">
      {/* ① 今日 Skill Top 10 */}
      <GlassPanel radius={24} className="p-5">
        <CardHead
          icon={<IconSpark size={18} />}
          title="今日 Skill Top 10"
          desc="每日更新 · 综合收藏 / 下载 / 复用 / 更新活跃度"
          extra={<Tag tone="gold" size="xs">🔥 热榜</Tag>}
        />

        {top10.length === 0 ? (
          <EmptyState
            compact
            icon="📈"
            title="暂无热榜数据"
            desc="还没有通过审核的内容，先去发布第一条吧。"
          />
        ) : (
          <div className="flex flex-col gap-0.5">
            {top10.map((item) => (
              <Row
                key={item.rank}
                ariaLabel={`第 ${item.rank} 名 ${item.title}`}
                onClick={() => openPost(item.postId)}
              >
                <span
                  className="flex h-6 w-6 shrink-0 items-center justify-center rounded-m12 text-[12px] font-bold"
                  style={rankStyle(item.rank)}
                >
                  {item.rank}
                </span>
                <span className="ink min-w-0 flex-1 truncate text-[13.5px] font-medium">
                  {item.title}
                </span>
                <span className="sub shrink-0 text-[12px]">{`${item.metric} ${item.metricLabel}`}</span>
              </Row>
            ))}
          </div>
        )}

        <p
          className="sub mb-0 mt-3 border-0 border-t border-solid pt-2.5 text-[12px] leading-5"
          style={{ borderColor: 'rgba(122,174,192,0.24)' }}
        >
          基于后端实时行为数据计算的每日榜单。
        </p>
      </GlassPanel>

      {/* ② 为你推荐 */}
      <GlassPanel radius={24} className="p-5">
        <CardHead
          icon={<IconStar size={18} filled />}
          title="为你推荐"
          desc="根据你近期浏览与所在部门生成"
        />

        {recommended.length === 0 ? (
          <EmptyState
            compact
            icon="✨"
            title="暂无推荐内容"
            desc="内容沉淀越多，推荐越懂你。"
          />
        ) : (
          <div className="flex flex-col gap-0.5">
            {recommended.map((item) => (
              <Row key={item.id} ariaLabel={`查看 ${item.title}`} onClick={() => openPost(item.postId)}>
                <span className="min-w-0 flex-1">
                  <span className="ink block truncate text-[13.5px] font-semibold">{item.title}</span>
                  <span className="sub mt-0.5 block truncate text-[13px]">{item.subtitle}</span>
                </span>
                <span className="sub shrink-0">
                  <IconArrowRight size={14} />
                </span>
              </Row>
            ))}
          </div>
        )}
      </GlassPanel>

      {/* 「更多」展开/收起（REQ-V25-11） */}
      <button
        type="button"
        onClick={() => setMoreOpen((v) => !v)}
        aria-expanded={moreOpen}
        className="flex w-full cursor-pointer items-center justify-center gap-1.5 rounded-full border-0 px-3 py-2.5 text-[13px] font-medium transition-all"
        style={{
          background: 'rgba(255,255,255,0.56)',
          color: '#2F6274',
          boxShadow: 'inset 0 0 0 1px rgba(255,255,255,0.6)',
        }}
      >
        <IconDots size={16} />
        {moreOpen ? '收起更多' : '更多内容'}
        <span
          className="flex items-center transition-transform duration-200"
          style={{ transform: moreOpen ? 'rotate(90deg)' : 'none' }}
        >
          <IconArrowRight size={14} />
        </span>
      </button>

      {moreOpen ? (
        <div className="fade-up flex flex-col gap-5">
          {/* ③ 热门标签 */}
          <GlassPanel radius={24} className="p-5">
            <CardHead icon={<IconFilter size={18} />} title="热门标签" desc="最近一周被检索最多的关键词" />
            <div className="flex flex-wrap gap-2">
              {HOME_TAGS.map((t) => (
                <Tag key={t} tone="cyan">
                  {t}
                </Tag>
              ))}
            </div>
          </GlassPanel>
        </div>
      ) : null}
    </div>
  );
}
