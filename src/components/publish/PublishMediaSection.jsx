import React, { useState } from 'react';
import GlassPanel from '../GlassPanel.jsx';
import FileUploader from '../upload/FileUploader.jsx';
import { IconUpload } from '../Icons.jsx';

/**
 * 发布页 · 步骤 2「媒体（可选）」区（v2.1 需求 C）
 * 类型切换（图片 / 视频 / Live）+ 通用上传器（purpose='media'）。
 * value = 已完成 MediaItem 数组（可混合类型），onChange 回调给发布页表单。
 */
const MEDIA_TABS = [
  { value: 'image', label: '图片' },
  { value: 'video', label: '视频' },
  { value: 'live', label: 'Live' },
];

export default function PublishMediaSection({ value = [], onChange, onBusyChange }) {
  const [tab, setTab] = useState('image');

  const images = value.filter((m) => m.type === 'image').length;
  const videos = value.filter((m) => m.type === 'video' || m.type === 'live').length;

  return (
    <GlassPanel radius={28} className="p-6 sm:p-7">
      <div className="mb-3 flex items-center gap-2">
        <span style={{ color: '#3D6E7F', display: 'flex' }}>
          <IconUpload size={18} />
        </span>
        <p className="ink m-0 text-[15px] font-bold">媒体（可选）</p>
        <span className="sub ml-auto text-[12px]">图片 {images}/{9} · 视频 {videos}/{3}</span>
      </div>

      <div className="mb-4 flex flex-wrap items-center gap-2">
        {MEDIA_TABS.map((t) => {
          const active = tab === t.value;
          return (
            <button
              key={t.value}
              type="button"
              onClick={() => setTab(t.value)}
              className="cursor-pointer rounded-full border-0 px-3.5 py-1.5 text-[13px] transition-all"
              style={{
                background: active ? 'rgba(122,174,192,0.28)' : 'rgba(255,255,255,0.56)',
                color: active ? '#2F6274' : '#3D6E7F',
                fontWeight: active ? 700 : 500,
                boxShadow: active ? 'inset 0 0 0 1px rgba(122,174,192,0.5)' : 'inset 0 0 0 1px rgba(255,255,255,0.6)',
              }}
            >
              {t.label}
            </button>
          );
        })}
      </div>

      <FileUploader
        purpose="media"
        mediaType={tab}
        value={value}
        onChange={onChange}
        onBusyChange={onBusyChange}
      />

      <p className="sub m-0 mt-3 text-[13px] leading-6">
        支持 jpg / png / webp / gif、mp4 / webm；单文件 ≤50MB；Live 以上传的短视频呈现（详情页循环播放 + Live 角标）。
      </p>
    </GlassPanel>
  );
}
