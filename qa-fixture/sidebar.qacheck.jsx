/**
 * QA 独立校验（不复用工程师的 smoke 用例）：
 * 真实 SSR 渲染首页，逐条核对右侧栏四张卡的完整内容与响应式类。
 */
import { describe, it, expect } from 'vitest';
import React from 'react';
import { renderToString } from 'react-dom/server';
import { ThemeProvider, StyledEngineProvider } from '@mui/material/styles';
import App from '../src/App.jsx';
import { moodTheme } from '../src/theme/moodTheme.js';
import { AppProvider } from '../src/state/AppContext.jsx';
import {
  HOME_TOP10,
  HOME_RECOMMENDED,
  HOME_TAGS,
  HOME_SAFETY_NOTE,
} from '../src/data/mockData.js';

const renderHome = () =>
  renderToString(
    <StyledEngineProvider injectFirst>
      <ThemeProvider theme={moodTheme}>
        <AppProvider initialOverrides={{ view: 'home' }}>
          <App />
        </AppProvider>
      </ThemeProvider>
    </StyledEngineProvider>
  );

describe('QA · 首页右侧栏独立核对', () => {
  const html = renderHome();

  it('Top10 卡：标题/副标/5 行榜单/复用数/脚注全部渲染', () => {
    expect(html).toContain('今日 Skill Top 10');
    expect(html).toContain('每日更新');
    expect(HOME_TOP10).toHaveLength(5);
    for (const row of HOME_TOP10) {
      expect(html).toContain(row.name);
      expect(html).toContain(`${row.reuse} 复用`);
    }
    expect(html).toContain('基于后端实时行为数据计算的每日榜单。');
  });

  it('为你推荐：≥3 条且每条标题都渲染', () => {
    expect(html).toContain('为你推荐');
    expect(HOME_RECOMMENDED.length).toBeGreaterThanOrEqual(3);
    for (const r of HOME_RECOMMENDED) expect(html).toContain(r.title);
  });

  it('热门标签：≥6 个 chip 且全部渲染', () => {
    expect(html).toContain('热门标签');
    expect(HOME_TAGS.length).toBeGreaterThanOrEqual(6);
    for (const t of HOME_TAGS) expect(html).toContain(t);
  });

  it('安全与边界：含「不托管、不安装、不运行」', () => {
    expect(html).toContain('安全与边界');
    expect(HOME_SAFETY_NOTE).toContain('不托管、不安装、不运行');
    expect(html).toContain(HOME_SAFETY_NOTE);
  });

  it('响应式：双栏容器与 360px sticky 侧栏的类名进入渲染结果', () => {
    expect(html).toMatch(/lg:flex-row/);
    expect(html).toMatch(/<aside[^>]*lg:w-\[360px\]/);
    expect(html).toMatch(/lg:sticky/);
    expect(html).toMatch(/lg:overflow-y-auto/);
  });

  it('侧栏榜单行为可交互按钮，带无障碍标签', () => {
    expect(html).toMatch(/aria-label="第 1 名 客户访谈整理"/);
  });
});
