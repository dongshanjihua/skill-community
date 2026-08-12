import React from 'react';
import Button from '@mui/material/Button';

export default function EmptyState({
  icon = '🍃',
  title = '这里还没有内容',
  desc = '',
  actionText = '',
  onAction,
  compact = false,
}) {
  return (
    <div
      className={`flex flex-col items-center justify-center text-center ${
        compact ? 'py-8 px-4' : 'py-14 px-6'
      }`}
    >
      <div
        className="mb-4 flex items-center justify-center rounded-full"
        style={{
          width: compact ? 52 : 72,
          height: compact ? 52 : 72,
          fontSize: compact ? 24 : 32,
          background: 'rgba(255,255,255,0.66)',
          border: '1px solid rgba(255,255,255,0.7)',
          boxShadow: '0 6px 18px rgba(31,31,31,0.08)',
        }}
      >
        <span>{icon}</span>
      </div>
      <p className={`ink font-semibold ${compact ? 'text-sm' : 'text-base'}`} style={{ margin: 0 }}>
        {title}
      </p>
      {desc ? (
        <p className="sub mt-2 max-w-md text-sm leading-6" style={{ margin: '8px 0 0' }}>
          {desc}
        </p>
      ) : null}
      {actionText && onAction ? (
        <Button variant="outlined" color="primary" className="mt-5" onClick={onAction}>
          {actionText}
        </Button>
      ) : null}
    </div>
  );
}
