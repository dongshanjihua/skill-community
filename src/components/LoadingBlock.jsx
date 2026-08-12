import React from 'react';
import Skeleton from '@mui/material/Skeleton';
import CircularProgress from '@mui/material/CircularProgress';
import GlassPanel from './GlassPanel.jsx';

/** 卡片骨架屏 */
export function SkeletonCardGrid({ count = 6 }) {
  return (
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
      {Array.from({ length: count }).map((_, i) => (
        <GlassPanel key={i} radius={24} className="p-5">
          <div className="flex items-center gap-2">
            <Skeleton variant="rounded" width={64} height={22} sx={{ borderRadius: 999 }} />
            <Skeleton variant="rounded" width={48} height={22} sx={{ borderRadius: 999 }} />
          </div>
          <Skeleton variant="text" height={30} sx={{ mt: 1.5 }} />
          <Skeleton variant="text" width="86%" />
          <Skeleton variant="text" width="62%" />
          <div className="mt-4 flex items-center gap-3">
            <Skeleton variant="circular" width={32} height={32} />
            <Skeleton variant="text" width={120} />
          </div>
        </GlassPanel>
      ))}
    </div>
  );
}

/** 详情页骨架屏 */
export function SkeletonDetail() {
  return (
    <GlassPanel radius={28} className="p-6 sm:p-8">
      <Skeleton variant="rounded" width={110} height={24} sx={{ borderRadius: 999 }} />
      <Skeleton variant="text" height={46} sx={{ mt: 2 }} />
      <Skeleton variant="text" width="46%" />
      <Skeleton variant="rounded" height={140} sx={{ mt: 3, borderRadius: 4 }} />
      <Skeleton variant="text" sx={{ mt: 3 }} />
      <Skeleton variant="text" width="92%" />
      <Skeleton variant="text" width="78%" />
    </GlassPanel>
  );
}

/** 行内 spinner */
export function InlineSpinner({ text = '加载中…' }) {
  return (
    <div className="flex items-center justify-center gap-3 py-10">
      <CircularProgress size={22} thickness={4.5} />
      <span className="sub text-sm">{text}</span>
    </div>
  );
}
