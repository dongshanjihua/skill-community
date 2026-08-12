import React from 'react';
import { IconLive } from '../Icons.jsx';

/**
 * 详情页媒体墙（v2.1 需求 C）
 * ------------------------------------------------------------
 * 纯展示组件：按 media 数组渲染——
 *   image → `<img>`（响应式网格，最多 9 张）
 *   video → `<video controls preload="metadata">`（最多 3 条）
 *   live  → `<video autoPlay loop muted playsInline>` + 右上角「Live」角标
 * 均带 width/height 样式防布局跳动（数据缺失时按 16:9 占位）。
 */

/** 视频 / Live 公共样式：给定宽高或回退 16:9 */
function videoStyle(item) {
  const style = { width: '100%', borderRadius: 16, background: 'rgba(31,31,31,0.08)' };
  if (item.width && item.height) {
    style.aspectRatio = `${item.width} / ${item.height}`;
  } else {
    style.aspectRatio = '16 / 9';
  }
  return style;
}

function LiveBadge() {
  return (
    <span
      className="absolute right-2.5 top-2.5 flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-bold text-white"
      style={{ background: 'rgba(214,69,65,0.92)' }}
    >
      <IconLive size={12} /> Live
    </span>
  );
}

export default function MediaWall({ media }) {
  if (!Array.isArray(media) || media.length === 0) return null;

  const images = media.filter((m) => m.type === 'image').slice(0, 9);
  const videos = media.filter((m) => m.type === 'video').slice(0, 3);
  const lives = media.filter((m) => m.type === 'live').slice(0, 3);

  return (
    <div className="flex flex-col gap-4">
      {/* 图片网格（≤9） */}
      {images.length ? (
        <div
          className="grid gap-2.5"
          style={{
            gridTemplateColumns:
              images.length === 1 ? 'minmax(0, 560px)' : 'repeat(auto-fill, minmax(200px, 1fr))',
          }}
        >
          {images.map((img) => (
            <img
              key={img.url}
              src={img.url}
              alt={img.name || ''}
              loading="lazy"
              className="w-full rounded-m16 object-cover"
              style={{
                aspectRatio: img.width && img.height ? `${img.width} / ${img.height}` : '16 / 9',
                background: 'rgba(31,31,31,0.08)',
                maxHeight: 520,
              }}
            />
          ))}
        </div>
      ) : null}

      {/* 普通视频（≤3） */}
      {videos.length
        ? videos.map((v) => (
            <video
              key={v.url}
              src={v.url}
              controls
              preload="metadata"
              playsInline
              style={videoStyle(v)}
            />
          ))
        : null}

      {/* Live 短视频（循环 + 角标） */}
      {lives.length
        ? lives.map((v) => (
            <div key={v.url} className="relative">
              <video
                src={v.url}
                autoPlay
                loop
                muted
                playsInline
                preload="metadata"
                style={videoStyle(v)}
              />
              <LiveBadge />
            </div>
          ))
        : null}
    </div>
  );
}
