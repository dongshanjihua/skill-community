import React from 'react';
import GlassPanel from './GlassPanel.jsx';
import StatusChip, { Tag } from './StatusChip.jsx';
import { IconEye, IconBookmark, IconStar, IconComment } from './Icons.jsx';
import { formatCount, formatRating, shortDate } from '../utils/format.js';
import { CATEGORY_META, CATEGORY_FALLBACK_ICON } from '../data/constants.js';

function Avatar({ name }) {
  return (
    <div
      className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-xs font-semibold text-white"
      style={{ background: 'linear-gradient(135deg,#7AAEC0 0%,#5EC7D9 100%)' }}
    >
      {name.slice(0, 1)}
    </div>
  );
}

export default function PostCard({
  post,
  onOpen,
  commentCount = 0,
  favorited = false,
  ownerNote = '',
  compact = false,
}) {
  const meta = CATEGORY_META[post.category] || { icon: CATEGORY_FALLBACK_ICON, tone: 'cyan' };
  const CategoryIcon = meta.icon;
  // v2.1：media[0] 为图片时展示 16:9 缩略图（视频 / Live 缩略图 P2 后置）
  const cover =
    Array.isArray(post.media) && post.media.length && post.media[0].type === 'image'
      ? post.media[0]
      : null;

  return (
    <GlassPanel
      radius={24}
      hover
      className={`flex h-full flex-col ${compact ? 'p-4' : 'p-5'}`}
      onClick={() => onOpen && onOpen(post.id)}
      role="button"
      tabIndex={0}
      onKeyDown={(e) => {
        if ((e.key === 'Enter' || e.key === ' ') && onOpen) {
          e.preventDefault();
          onOpen(post.id);
        }
      }}
    >
      {cover ? (
        <div className="mb-3 aspect-video w-full overflow-hidden rounded-m16" style={{ background: 'rgba(31,31,31,0.08)' }}>
          <img src={cover.url} alt={cover.name || post.title} loading="lazy" className="h-full w-full object-cover" />
        </div>
      ) : null}
      <div className="mb-2.5 flex flex-wrap items-center gap-1.5">
        <Tag tone="cyan" size="xs">
          <span className="flex items-center gap-1">
            <CategoryIcon size={14} /> {post.category}
          </span>
        </Tag>
        <Tag tone="muted" size="xs">
          {post.type === 'skill' ? '技能' : '经验'}
        </Tag>
        <StatusChip status={post.status} hot={post.hot} size="xs" />
        {favorited ? (
          <Tag tone="cyan" size="xs">
            已收藏
          </Tag>
        ) : null}
      </div>

      <h3 className="ink m-0 text-base font-bold leading-6 sm:text-[17px]">{post.title}</h3>

      <p className="sub mt-2 mb-0 line-clamp-2 text-[15px] leading-6">{post.summary}</p>

      {ownerNote ? (
        <p
          className="mt-2.5 mb-0 rounded-m12 px-3 py-2 text-xs leading-5"
          style={{ background: 'rgba(122,174,192,0.18)', color: '#2F6274' }}
        >
          {ownerNote}
        </p>
      ) : null}

      <div className="mt-4 flex items-center gap-2.5">
        <Avatar name={post.author.name} />
        <div className="min-w-0">
          <p className="ink m-0 truncate text-[13px] font-medium">{post.author.name}</p>
          <p className="sub m-0 truncate text-[12px]">
            {post.author.dept} · {shortDate(post.createdAt)}
          </p>
        </div>
      </div>

      <div
        className="mt-4 flex items-center gap-4 border-0 border-t border-solid pt-3 text-[12px]"
        style={{ borderColor: 'rgba(122,174,192,0.24)', color: '#3D6E7F' }}
      >
        <span className="flex items-center gap-1">
          <IconEye size={14} /> {formatCount(post.reads)}
        </span>
        <span className="flex items-center gap-1">
          <IconBookmark size={14} /> {formatCount(post.favs)}
        </span>
        <span className="flex items-center gap-1" style={{ color: '#B08337' }}>
          <IconStar size={14} filled /> {formatRating(post.rating)}
          <span className="sub">({post.ratingCount})</span>
        </span>
        <span className="flex items-center gap-1">
          <IconComment size={14} /> {commentCount}
        </span>
      </div>
    </GlassPanel>
  );
}
