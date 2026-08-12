import React from 'react';
import { STATUS_META } from '../data/constants.js';

const TONE_STYLE = {
  cyan: { background: 'rgba(122,174,192,0.18)', color: '#2F6274', border: '1px solid rgba(122,174,192,0.45)' },
  gold: { background: 'rgba(240,194,138,0.24)', color: '#8A5F22', border: '1px solid rgba(240,194,138,0.55)' },
  warning: { background: 'rgba(214,162,74,0.18)', color: '#8A6013', border: '1px solid rgba(214,162,74,0.45)' },
  danger: { background: 'rgba(210,112,95,0.16)', color: '#96382A', border: '1px solid rgba(210,112,95,0.42)' },
  success: { background: 'rgba(95,169,140,0.18)', color: '#2E6B54', border: '1px solid rgba(95,169,140,0.45)' },
  muted: { background: 'rgba(61,110,127,0.12)', color: '#3D6E7F', border: '1px solid rgba(61,110,127,0.28)' },
};

export function Tag({ tone = 'cyan', children, size = 'sm', className = '' }) {
  const style = TONE_STYLE[tone] || TONE_STYLE.cyan;
  const sizeCls = size === 'xs' ? 'text-[11px] px-2 py-[2px]' : 'text-xs px-2.5 py-[3px]';
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full font-medium leading-5 ${sizeCls} ${className}`}
      style={style}
    >
      {children}
    </span>
  );
}

export default function StatusChip({ status = 'normal', hot = false, size = 'sm' }) {
  if (hot && status === 'normal') {
    return (
      <Tag tone="gold" size={size}>
        🔥 热门
      </Tag>
    );
  }
  const meta = STATUS_META[status] || STATUS_META.normal;
  return (
    <Tag tone={meta.tone} size={size}>
      {meta.label}
    </Tag>
  );
}
