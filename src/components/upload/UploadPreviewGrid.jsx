import React from 'react';
import { IconClose, IconFile, IconPlay, IconRetry, IconUpload, IconLive } from '../Icons.jsx';
import { formatCount } from '../../utils/format.js';

/**
 * 上传预览网格（v2.1，被 FileUploader 复用）
 * ------------------------------------------------------------
 * 纯展示组件：接收「展示条目」数组并渲染。
 * - media（layout='grid'）：图片缩略图 / 视频播放占位 / Live 角标；
 * - file（layout='list'）：文件行（IconFile + 名称 + 大小）。
 * 上传中显示进度遮罩，失败显示错误遮罩 + 重试按钮；每个条目可删除。
 *
 * items 元素约定：
 *   { key, status: 'done'|'uploading'|'error', previewUrl?, name, size?, type, isLive?, progress?, error? }
 */
function formatBytes(size = 0) {
  if (!size) return '';
  const n = Number(size);
  if (n < 1024) return `${n} B`;
  if (n < 1024 * 1024) return `${(n / 1024).toFixed(1)} KB`;
  return `${(n / 1024 / 1024).toFixed(1)} MB`;
}

function LiveBadge() {
  return (
    <span
      className="absolute left-1.5 top-1.5 flex items-center gap-1 rounded-full px-1.5 py-0.5 text-[10px] font-bold text-white"
      style={{ background: 'rgba(214,69,65,0.92)' }}
    >
      <IconLive size={11} /> Live
    </span>
  );
}

function StatusOverlay({ status, progress, error, onRetry }) {
  if (status === 'uploading') {
    return (
      <div className="absolute inset-0 flex flex-col items-center justify-center gap-1" style={{ background: 'rgba(31,31,31,0.42)' }}>
        <span className="text-[11px] font-semibold text-white">
          {progress != null ? `上传中 ${progress}%` : '上传中…'}
        </span>
        <div className="h-1 w-16 overflow-hidden rounded-full" style={{ background: 'rgba(255,255,255,0.35)' }}>
          <div className="h-full rounded-full" style={{ background: '#5EC7D9', width: progress != null ? `${progress}%` : '55%' }} />
        </div>
      </div>
    );
  }
  if (status === 'error') {
    return (
      <div className="absolute inset-0 flex flex-col items-center justify-center gap-1.5" style={{ background: 'rgba(150,56,42,0.28)' }}>
        <span className="max-w-[90%] truncate px-1 text-[10.5px] font-semibold text-white">上传失败</span>
        <button
          type="button"
          onClick={(e) => { e.stopPropagation(); onRetry(); }}
          className="flex cursor-pointer items-center gap-1 rounded-full border-0 px-2 py-0.5 text-[11px] font-bold text-white"
          style={{ background: 'rgba(31,31,31,0.55)' }}
        >
          <IconRetry size={12} /> 重试
        </button>
      </div>
    );
  }
  return null;
}

/** 媒体网格条目（image / video / live） */
function MediaTile({ item, onRemove }) {
  const isVideo = item.type === 'video' || item.type === 'live';
  return (
    <div className="relative aspect-square overflow-hidden rounded-m16" style={{ background: 'rgba(31,31,31,0.08)', border: '1px solid rgba(122,174,192,0.24)' }}>
      {item.status === 'done' || item.status === 'uploading' ? (
        item.previewUrl ? (
          <img src={item.previewUrl} alt={item.name} className="h-full w-full object-cover" loading="lazy" />
        ) : null
      ) : null}
      {isVideo ? (
        <div className="absolute inset-0 flex items-center justify-center" style={{ background: 'rgba(31,31,31,0.18)' }}>
          <span className="flex h-9 w-9 items-center justify-center rounded-full text-white" style={{ background: 'rgba(31,31,31,0.55)' }}>
            <IconPlay size={18} />
          </span>
        </div>
      ) : null}
      {item.isLive ? <LiveBadge /> : null}
      <StatusOverlay status={item.status} progress={item.progress} error={item.error} onRetry={() => item.onRetry?.()} />
      <button
        type="button"
        aria-label={`删除 ${item.name || ''}`}
        onClick={(e) => { e.stopPropagation(); onRemove(item.key); }}
        className="absolute right-1.5 top-1.5 flex h-6 w-6 cursor-pointer items-center justify-center rounded-full border-0 text-white"
        style={{ background: 'rgba(31,31,31,0.55)' }}
      >
        <IconClose size={13} />
      </button>
      {item.status === 'done' && item.name ? (
        <span className="absolute bottom-0 left-0 right-0 truncate px-1.5 py-0.5 text-[10px] text-white" style={{ background: 'rgba(31,31,31,0.45)' }}>
          {item.name}
        </span>
      ) : null}
    </div>
  );
}

/** 文件列表条目（purpose='file'） */
function FileRow({ item, onRemove }) {
  return (
    <div className="relative flex items-center gap-2.5 rounded-m16 px-3 py-2.5" style={{ background: 'rgba(255,255,255,0.6)', border: '1px solid rgba(122,174,192,0.24)' }}>
      <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-m12" style={{ background: 'rgba(122,174,192,0.18)', color: '#2F6274' }}>
        <IconFile size={18} />
      </span>
      <div className="min-w-0 flex-1">
        <p className="ink m-0 truncate text-[13px] font-medium">{item.name}</p>
        <p className="sub m-0 text-[12px]">{formatBytes(item.size)}</p>
      </div>
      {item.status === 'error' ? (
        <button type="button" onClick={() => item.onRetry?.()} className="flex cursor-pointer items-center gap-1 rounded-full border-0 px-2 py-1 text-[12px] font-bold" style={{ color: '#96382A', background: 'rgba(122,174,192,0.28)' }}>
          <IconRetry size={13} /> 重试
        </button>
      ) : null}
      {item.status === 'uploading' ? (
        <span className="sub flex items-center gap-1 text-[12px]">
          <IconUpload size={13} /> {item.progress != null ? `${item.progress}%` : '上传中…'}
        </span>
      ) : null}
      <button type="button" aria-label={`删除 ${item.name || ''}`} onClick={() => onRemove(item.key)} className="flex h-6 w-6 shrink-0 cursor-pointer items-center justify-center rounded-full border-0" style={{ color: '#96382A', background: 'rgba(210,112,95,0.18)' }}>
        <IconClose size={13} />
      </button>
    </div>
  );
}

export default function UploadPreviewGrid({ items = [], layout = 'grid', onRemove, onRetry }) {
  if (!items.length) {
    return (
      <div className="flex items-center gap-2.5 rounded-m16 border-0 px-4 py-4" style={{ background: 'rgba(255,255,255,0.5)', border: '1px dashed rgba(122,174,192,0.4)', color: '#3D6E7F' }}>
        <IconUpload size={18} />
        <span className="sub text-[13px]">尚未选择文件，点击「添加」开始上传</span>
      </div>
    );
  }

  return layout === 'list' ? (
    <div className="flex flex-col gap-2">
      {items.map((item) => (
        <FileRow key={item.key} item={item} onRemove={onRemove} />
      ))}
    </div>
  ) : (
    <div className="grid grid-cols-3 gap-2.5 sm:grid-cols-4">
      {items.map((item) => (
        <MediaTile key={item.key} item={item} onRemove={onRemove} />
      ))}
    </div>
  );
}
