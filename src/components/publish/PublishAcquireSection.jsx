import React from 'react';
import TextField from '@mui/material/TextField';
import GlassPanel from '../GlassPanel.jsx';
import FileUploader from '../upload/FileUploader.jsx';
import { IconDownload } from '../Icons.jsx';

/**
 * 发布页 · 步骤 3「获取 Skill」区（v2.1 需求 B）
 * ① 仓库/下载链接输入；② 上传安装包 / ZIP（真实上传到 storage，purpose='file'）。
 * 发布类型为「仅经验贴」时整区隐藏并提示，避免语义矛盾。
 */
export default function PublishAcquireSection({
  link = '',
  file = null,
  publishType = 'share',
  onLinkChange,
  onFileChange,
  onBusyChange,
}) {
  if (publishType === 'experience-only') {
    return (
      <GlassPanel radius={28} className="p-6 sm:p-7">
        <p className="ink m-0 text-[15px] font-bold">获取 Skill</p>
        <p className="sub m-0 mt-2 text-[13px] leading-6">
          仅经验贴无需提供 Skill 文件，本条内容不展示「获取方式」区。
        </p>
      </GlassPanel>
    );
  }

  return (
    <GlassPanel radius={28} className="p-6 sm:p-7">
      <div className="mb-4 flex items-center gap-2">
        <span style={{ color: '#3D6E7F', display: 'flex' }}>
          <IconDownload size={18} />
        </span>
        <p className="ink m-0 text-[15px] font-bold">获取 Skill</p>
      </div>

      <TextField
        label="仓库 / 下载链接"
        fullWidth
        value={link}
        onChange={onLinkChange}
        helperText="粘贴内网仓库或下载地址；链接与上传文件可同时提供"
      />

      <p className="ink m-0 mb-2 mt-5 text-[13px] font-semibold">上传安装包 / ZIP</p>
      <FileUploader
        purpose="file"
        value={file ? [file] : []}
        onChange={(items) => onFileChange(items[0] || null)}
        onBusyChange={onBusyChange}
      />
      <p className="sub m-0 mt-2 text-[13px] leading-6">
        支持 zip / rar / 7z / tar.gz 等压缩包；单文件 ≤50MB；大文件建议放内网盘后贴链接。
      </p>
    </GlassPanel>
  );
}
