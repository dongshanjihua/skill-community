import React, { useEffect, useMemo, useRef, useState } from 'react';
import Button from '@mui/material/Button';
import UploadPreviewGrid from './UploadPreviewGrid.jsx';
import { IconUpload } from '../Icons.jsx';
import { isSupabaseConfigured } from '../../lib/supabaseClient.js';
import { useApp } from '../../state/AppContext.jsx';
import { uploadFileToStorage, removeUploadedFiles } from '../../data/repository.js';
import { UPLOAD_LIMITS } from '../../data/constants.js';

/**
 * 通用文件上传器（v2.1，需求 B/C 共用）
 * ------------------------------------------------------------
 * 受控组件：value = 「已上传完成对象数组」，onChange 在完成后回调；
 * 内部持有 uploading / error 状态（不进入提交载荷），通过 onBusyChange 上报
 * 「是否有未完成/失败的上传」供父级拦截提交。
 *
 * @param {('media'|'file')} purpose        用途：media → media/ 前缀，file → files/ 前缀
 * @param {string} [accept]                 接受类型（默认取 UPLOAD_LIMITS）
 * @param {number} [maxCount]               file 用途最大数量（默认 1）
 * @param {number} [maxSizeMB]              单文件上限（默认 50）
 * @param {('image'|'video'|'live')} [mediaType] media 用途下当前上传类型
 * @param {Array} value                     已完成对象数组（MediaItem[] 或 AcquireFile[]）
 * @param {Function} onChange(items)        已完成数组变更回调
 * @param {Function} [onBusyChange]         上传中/失败存在与否的回调
 * @param {('grid'|'list')} [layout]        预览布局（media=grid / file=list）
 * @param {boolean} [disabled]              强制禁用
 */

function extOf(name = '') {
  const m = /\.([a-zA-Z0-9]+)$/.exec(String(name));
  return m ? m[1].toLowerCase() : '';
}

function matchesAccept(file, accept = '') {
  const list = String(accept).split(',').map((s) => s.trim().toLowerCase()).filter(Boolean);
  if (!list.length) return true;
  const ext = `.${extOf(file.name)}`;
  const mime = (file.type || '').toLowerCase();
  return list.some((item) => (item.startsWith('.') && ext === item) || (mime && item === mime));
}

/** 读取图片/视频宽高（best-effort，失败不阻塞上传；SSR 环境跳过） */
function readDimensions(file, type) {
  return new Promise((resolve) => {
    if (typeof document === 'undefined') { resolve({}); return; }
    try {
      const url = URL.createObjectURL(file);
      if (type === 'image') {
        const img = new Image();
        img.onload = () => { URL.revokeObjectURL(url); resolve({ width: img.naturalWidth, height: img.naturalHeight }); };
        img.onerror = () => { URL.revokeObjectURL(url); resolve({}); };
        img.src = url;
      } else {
        const video = document.createElement('video');
        video.preload = 'metadata';
        video.onloadedmetadata = () => {
          URL.revokeObjectURL(url);
          resolve({ width: video.videoWidth, height: video.videoHeight });
        };
        video.onerror = () => { URL.revokeObjectURL(url); resolve({}); };
        video.src = url;
      }
    } catch (e) {
      resolve({});
    }
  });
}

export default function FileUploader({
  purpose = 'media',
  accept,
  maxCount,
  maxSizeMB = UPLOAD_LIMITS.maxSizeMB,
  mediaType = 'image',
  value = [],
  onChange,
  onBusyChange,
  layout,
  disabled = false,
}) {
  const { showToast } = useApp();
  const inputRef = useRef(null);
  const [inflight, setInflight] = useState([]);
  const valueRef = useRef(value);

  useEffect(() => { valueRef.current = value; }, [value]);

  const isMedia = purpose === 'media';
  const acceptAttr = accept ?? (isMedia ? UPLOAD_LIMITS.mediaAccept : UPLOAD_LIMITS.fileAccept);
  const gridLayout = layout ?? (isMedia ? 'grid' : 'list');
  const maxSizeBytes = maxSizeMB * 1024 * 1024;
  const maxFileCount = maxCount ?? 1;
  const uploadDisabled = disabled || !isSupabaseConfigured;

  // 数量校验（media 按类型分桶：图 ≤9 / 视频+Live ≤3）
  const usedCounts = useMemo(() => {
    const doneImages = value.filter((m) => m.type === 'image').length;
    const doneVideos = value.filter((m) => m.type === 'video' || m.type === 'live').length;
    const inflightImages = inflight.filter((it) => it.mediaType === 'image').length;
    const inflightVideos = inflight.filter((it) => it.mediaType === 'video' || it.mediaType === 'live').length;
    return { images: doneImages + inflightImages, videos: doneVideos + inflightVideos };
  }, [value, inflight]);

  // 有未完成/失败上传时通知父级（提交拦截依据）
  useEffect(() => {
    if (onBusyChange) onBusyChange(inflight.length > 0);
  }, [inflight, onBusyChange]);

  const canAdd = (count) => {
    if (!isMedia) return valueRef.current.length + inflight.length + count <= maxFileCount;
    if (mediaType === 'image') return usedCounts.images + count <= UPLOAD_LIMITS.maxImages;
    return usedCounts.videos + count <= UPLOAD_LIMITS.maxVideos;
  };

  // v2.4：XHR 直传（repository.uploadFileToStorage），onProgress 写回真实百分比
  const uploadNow = async (localId, file, fileMediaType) => {
    try {
      const res = await uploadFileToStorage({
        purpose: isMedia ? 'media' : 'file',
        file,
        onProgress: (percent) => {
          setInflight((prev) =>
            prev.map((x) => (x.localId === localId ? { ...x, progress: percent } : x))
          );
        },
      });
      if (!res.ok) throw new Error(res.error || '上传失败');
      const publicUrl = res.url;
      let dims = {};
      if (isMedia) dims = await readDimensions(file, fileMediaType);
      const doneItem = isMedia
        ? {
            type: fileMediaType,
            url: publicUrl,
            storagePath: res.path, // 清理时反解用
            name: file.name,
            size: file.size,
            mime: file.type || '',
            ...dims,
            createdAt: new Date().toISOString(),
          }
        : { url: publicUrl, storagePath: res.path, name: file.name, size: file.size, mime: file.type || '' };

      setInflight((prev) => {
        const target = prev.find((x) => x.localId === localId);
        if (target?.previewUrl && typeof URL !== 'undefined') URL.revokeObjectURL(target.previewUrl);
        return prev.filter((x) => x.localId !== localId);
      });
      const next = [...valueRef.current, doneItem];
      valueRef.current = next;
      onChange(next);
    } catch (e) {
      setInflight((prev) =>
        prev.map((x) => (x.localId === localId ? { ...x, status: 'error', error: e?.message || String(e) } : x))
      );
    }
  };

  const startUpload = (file, fileMediaType) => {
    const localId = `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
    const previewUrl = typeof URL !== 'undefined' ? URL.createObjectURL(file) : '';
    setInflight((prev) => [
      ...prev,
      { localId, file, mediaType: fileMediaType, status: 'uploading', progress: null, previewUrl, error: '' },
    ]);
    uploadNow(localId, file, fileMediaType);
  };

  const handleFiles = (fileList) => {
    const files = Array.from(fileList || []);
    if (!files.length) return;
    for (const file of files) {
      if (file.size > maxSizeBytes) {
        showToast(`「${file.name}」超过 ${maxSizeMB}MB，建议放内网盘后贴链接`, 'warning');
        continue;
      }
      if (!matchesAccept(file, acceptAttr)) {
        showToast(`「${file.name}」类型不支持`, 'warning');
        continue;
      }
      if (!canAdd(1)) {
        showToast(
          isMedia
            ? `数量超限：图片最多 ${UPLOAD_LIMITS.maxImages} 张、视频/Live 最多 ${UPLOAD_LIMITS.maxVideos} 条`
            : `最多上传 ${maxFileCount} 个文件`,
          'warning'
        );
        continue;
      }
      startUpload(file, isMedia ? mediaType : undefined);
    }
    if (inputRef.current) inputRef.current.value = '';
  };

  const removeItem = (key) => {
    // 已完成项按 url 匹配；上传中/失败项按 localId 匹配
    const inDone = valueRef.current.some((m) => m.url === key);
    if (inDone) {
      const target = valueRef.current.find((m) => m.url === key);
      // v2.4：联动删除 storage（best-effort，失败不阻塞本地移除；owner=auth.uid() 策略放行）
      if (target && isSupabaseConfigured) {
        removeUploadedFiles([target.storagePath || target.url]);
      }
      const next = valueRef.current.filter((m) => m.url !== key);
      valueRef.current = next;
      onChange(next);
      return;
    }
    setInflight((prev) => {
      const target = prev.find((x) => x.localId === key);
      if (target?.previewUrl && typeof URL !== 'undefined') URL.revokeObjectURL(target.previewUrl);
      return prev.filter((x) => x.localId !== key);
    });
  };

  const retryItem = (key) => {
    const target = inflight.find((x) => x.localId === key && x.status === 'error');
    if (!target) return;
    setInflight((prev) => prev.map((x) => (x.localId === key ? { ...x, status: 'uploading', error: '' } : x)));
    uploadNow(key, target.file, target.mediaType);
  };

  // 展示条目：已完成 + 上传中/失败 合并
  const displayItems = [
    ...value.map((m) => ({
      key: m.url,
      status: 'done',
      previewUrl: m.url,
      name: m.name,
      size: m.size,
      type: m.type,
      isLive: m.type === 'live',
      onRetry: undefined,
    })),
    ...inflight.map((it) => ({
      key: it.localId,
      status: it.status,
      previewUrl: it.previewUrl,
      name: it.file.name,
      size: it.file.size,
      type: isMedia ? it.mediaType : 'file',
      isLive: it.mediaType === 'live',
      progress: it.progress,
      error: it.error,
      onRetry: () => retryItem(it.localId),
    })),
  ];

  return (
    <div className="flex flex-col gap-3">
      <UploadPreviewGrid
        items={displayItems}
        layout={gridLayout}
        onRemove={removeItem}
        onRetry={retryItem}
      />

      <div className="flex flex-wrap items-center gap-3">
        <input
          ref={inputRef}
          type="file"
          hidden
          accept={acceptAttr}
          multiple={isMedia || maxFileCount > 1}
          onChange={(e) => handleFiles(e.target.files)}
        />
        <Button
          variant="outlined"
          color="primary"
          startIcon={<IconUpload size={17} />}
          disabled={uploadDisabled}
          onClick={() => inputRef.current?.click()}
        >
          添加{isMedia ? '' : '文件'}
        </Button>
        {!isSupabaseConfigured ? (
          <span className="sub text-[13px]">离线演示态：上传不可用，展示示例数据</span>
        ) : null}
      </div>
    </div>
  );
}
