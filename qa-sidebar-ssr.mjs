/**
 * QA 独立校验：不复用工程师写的测试用例，自行用 Vite SSR 管线渲染首页，
 * 逐条核对右侧栏四张卡的完整内容（5 行榜单 / 3 条推荐 / 8 个标签 / 安全提示）。
 */
import fs from 'node:fs';
import path from 'node:path';
import { createServer } from 'vite';
import React from 'react';
import { renderToString } from 'react-dom/server';
import { createRequire } from 'node:module';
const require2 = createRequire(import.meta.url);

const outDir = 'qa-ssr-out';
fs.mkdirSync(outDir, { recursive: true });

const server = await createServer({
  server: { middlewareMode: true, hmr: false },
  appType: 'custom',
  logLevel: 'error',
  // 沙箱限制：清理旧的 .vite/deps 会被 safe-delete 拦下，故指向全新 cacheDir
  cacheDir: 'node_modules/.vite-qa-ssr',
  optimizeDeps: { noDiscovery: true, include: [] },
});

const [{ default: App }, { moodTheme }, { AppProvider }, mui] = await Promise.all([
  server.ssrLoadModule('/src/App.jsx'),
  server.ssrLoadModule('/src/theme/moodTheme.js'),
  server.ssrLoadModule('/src/state/AppContext.jsx'),
  Promise.resolve(require2('@mui/material/styles')),
]);

const html = renderToString(
  React.createElement(
    mui.StyledEngineProvider,
    { injectFirst: true },
    React.createElement(
      mui.ThemeProvider,
      { theme: moodTheme },
      React.createElement(AppProvider, { initialOverrides: { view: 'home' } }, React.createElement(App))
    )
  )
);
await server.close();
fs.writeFileSync(path.join(outDir, 'home.html'), html);

const groups = {
  'Top10 卡': [
    '今日 Skill Top 10',
    '每日更新',
    '客户访谈整理',
    '312 复用',
    '周报自动生成',
    '286 复用',
    '监管报送看板',
    '240 复用',
    '会议纪要整理',
    '198 复用',
    '图片批量归档',
    '154 复用',
    '基于后端实时行为数据计算的每日榜单。',
  ],
  '为你推荐': ['为你推荐', '数据看板模板', '会议纪要整理', '图片批量归档'],
  '热门标签': ['热门标签', '周报', '数据分析', '自动化', '合规报送', '新人指南', '设计素材', '安全边界', 'AI 提效'],
  '安全与边界': ['安全与边界', '不托管、不安装、不运行', '仅做获取导航'],
};

let fail = 0;
console.log(`SSR HTML 长度：${html.length}`);
for (const [g, items] of Object.entries(groups)) {
  const miss = items.filter((t) => !html.includes(t));
  if (miss.length) fail += miss.length;
  console.log(
    `${miss.length === 0 ? 'OK  ' : 'FAIL'} ${g}（${items.length - miss.length}/${items.length}）` +
      (miss.length ? ' 缺: ' + miss.join(', ') : '')
  );
}

const structural = [
  ['aside 侧栏容器 + lg:w-[360px]', /<aside[^>]*lg:w-\[360px\]/],
  ['sticky 定位类', /lg:sticky/],
  ['独立滚动类', /lg:overflow-y-auto/],
  ['双栏容器 lg:flex-row', /lg:flex-row/],
];
for (const [name, re] of structural) {
  const ok = re.test(html);
  if (!ok) fail += 1;
  console.log(`${ok ? 'OK  ' : 'FAIL'} ${name}`);
}

console.log(fail === 0 ? '\nSIDEBAR SSR CHECKS PASSED' : `\n${fail} CHECK(S) FAILED`);
process.exit(fail === 0 ? 0 : 1);
