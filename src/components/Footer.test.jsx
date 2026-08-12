/**
 * Footer 组件冒烟测试（REQ-V26-09）
 * 验证 Footer 在 SSR 渲染中有「社区安全与边界说明」链接和版本号。
 */
import { describe, it, expect, vi } from 'vitest';
import React from 'react';
import { renderToString } from 'react-dom/server';

// MUI Dialog 用到的 Portal 在 SSR 不渲染 children；
// 但 Footer 本身（footer + button）不需要 Portal。
import Footer from './Footer.jsx';

// isolate any external deps
vi.mock('../data/constants.js', () => ({
  HOME_SAFETY_NOTE: '本社区为内部工具与技能分享平台。禁止上传公司敏感数据、客户信息、密钥与凭证。',
  STORAGE_BUCKET: 'skillhub',
  STORAGE_PATHS: { media: 'media', files: 'files' },
}));

describe('Footer 组件（REQ-V26-09）', () => {
  it('SSR 渲染含版本号 v2.6 和安全说明链接', () => {
    const html = renderToString(<Footer />);
    expect(html).toContain('v2.6');
    expect(html).toContain('社区安全与边界说明');
    expect(html).toContain('Skill 内享');
  });

  it('包含 footer 容器', () => {
    const html = renderToString(<Footer />);
    expect(html).toContain('<footer');
  });
});
