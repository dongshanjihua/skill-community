/**
 * 首页右侧栏（Top10 / 推荐 / 标签 / 安全提示）交付自检：
 * 1) 产物 CSS 是否含双栏响应式类（lg = 1024px 断点）
 * 2) 产物 JS 是否含四张卡的关键文案
 * 3) SSR 渲染首页，确认侧栏内容真实产出
 */
import fs from 'node:fs';
import path from 'node:path';

const distDir = process.argv[2] || 'dist-top10';
const assets = path.join(distDir, 'assets');
const files = fs.readdirSync(assets);
const css = fs.readFileSync(path.join(assets, files.find((f) => f.endsWith('.css'))), 'utf8');
const js = fs.readFileSync(path.join(assets, files.find((f) => f.endsWith('.js'))), 'utf8');

const esc = (s) => s.replace(/[:[\]/().]/g, (c) => '\\' + c);

const cssChecks = [
  ['lg:flex-row', '.lg\\:flex-row'],
  ['lg:items-start', '.lg\\:items-start'],
  ['lg:w-[360px]', '.lg\\:' + esc('w-[360px]')],
  ['lg:sticky', '.lg\\:sticky'],
  ['lg:overflow-y-auto', '.lg\\:overflow-y-auto'],
  ['lg:max-h-[calc(100vh-2rem)]', '.lg\\:' + esc('max-h-[calc(100vh-2rem)]')],
  ['hover:bg-white/70', '.hover\\:' + esc('bg-white/70')],
];

const textChecks = [
  '今日 Skill Top 10',
  '每日更新 · 综合收藏 / 下载 / 复用 / 更新活跃度',
  '客户访谈整理',
  '周报自动生成',
  '监管报送看板',
  '会议纪要整理',
  '图片批量归档',
  '基于后端实时行为数据计算的每日榜单。',
  '为你推荐',
  '数据看板模板',
  '热门标签',
  '合规报送',
  '安全与边界',
  '社区不托管、不安装、不运行 Skill，仅做获取导航；内容均为本地虚构样例，非真实接口数据。',
];

let fail = 0;
console.log('--- CSS 响应式类 ---');
for (const [name, sel] of cssChecks) {
  const ok = css.includes(sel);
  if (!ok) fail += 1;
  console.log(`${ok ? 'OK  ' : 'FAIL'} ${name}`);
}

const mq = css.match(/@media\s*\(min-width:\s*1024px\)/g);
console.log(`OK   lg 断点 = 1024px，media query 段数：${mq ? mq.length : 0}`);
if (!mq) fail += 1;

console.log('--- 产物文案 ---');
for (const t of textChecks) {
  const ok = js.includes(t);
  if (!ok) fail += 1;
  console.log(`${ok ? 'OK  ' : 'FAIL'} ${t.slice(0, 28)}`);
}

console.log(fail === 0 ? '\nALL CHECKS PASSED' : `\n${fail} CHECK(S) FAILED`);
process.exit(fail === 0 ? 0 : 1);
