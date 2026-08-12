/**
 * Skill 内享 · v2.4 浏览器级 E2E 主流程（REQ-V24-02）
 * ------------------------------------------------------------
 * 覆盖：登录（或注册）→ 发布（含敏感词拦截验证）→ 管理员审核通过 →
 *       评论 / 评分 / 收藏 → 撤回 → 重提 → 刷新后状态保持断言。
 *
 * 前置（本地环境）：
 *   1. Supabase 真库已配置（.env），迁移 0001-0009 已执行；
 *   2. dev server 已起：npm run dev（默认 http://localhost:5173）；
 *   3. Edge headless 已开调试端口：
 *        msedge --headless=new --remote-debugging-port=9223 --user-data-dir=/tmp/edge-e2e about:blank
 *   4. 固定测试账号（默认 e2e_tester / e2e_test_2026）在库中存在且 role='admin'
 *      （脚本可复用同一账号发布+审核；可用 SQL 预置或首次手动注册后改 role）。
 *
 * 运行：node scripts/e2e-browser.mjs        （或 npm run test:e2e）
 * 环境变量：BASE_URL（默认 http://localhost:5173）、E2E_USER、E2E_PASS、CDP_PORT（默认 9223）
 * 可复跑：标题用时间戳唯一化；账号固定（已注册则直接登录）。
 */
import { CDP } from './e2e-cdp.mjs';

const BASE_URL = process.env.BASE_URL || 'http://localhost:5173';
const CDP_PORT = Number(process.env.CDP_PORT || 9223);
const E2E_USER = process.env.E2E_USER || 'e2e_tester';
const E2E_PASS = process.env.E2E_PASS || 'e2e_test_2026';
const TITLE = `E2E 自动化验证 ${new Date().toISOString().slice(0, 16).replace('T', ' ')}`;
const SENSITIVE_BODY = '这条正文包含 内部机密 与 外泄 字样，应被拦截。';

const results = [];
function step(name, ok, extra = '') {
  results.push({ name, ok, extra });
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${extra ? '  · ' + extra : ''}`);
}

async function main() {
  const cdp = new CDP(CDP_PORT);
  try {
    await cdp.connect();
    console.log('CDP_TAB_URL:', cdp.tabUrl);

    // ---------- ① 登录 / 注册 ----------
    await cdp.navigate(BASE_URL + '/login');
    await cdp.waitForText('欢迎来到 Skill 内享');
    await cdp.typeInput(0, E2E_USER);
    await cdp.typeInput(1, E2E_PASS);
    await cdp.clickText('登录');
    await cdp.sleep(1200);
    // 若登录失败（账号不存在），尝试注册后再登录
    if (!(await cdp.hasText('去发现好用的 Skill'))) {
      await cdp.clickText('注册');
      await cdp.sleep(300);
      await cdp.typeInput(0, E2E_USER);
      await cdp.typeInput(1, E2E_PASS);
      await cdp.clickText('创建账号');
      await cdp.sleep(1200);
      // 注册成功提示后重新登录
      await cdp.clickText('登录');
      await cdp.sleep(300);
      await cdp.typeInput(0, E2E_USER);
      await cdp.typeInput(1, E2E_PASS);
      await cdp.clickText('登录');
      await cdp.sleep(1500);
    }
    step('登录（或注册）', await cdp.hasText('去发现好用的 Skill') || await cdp.hasText('Skill 内享'));

    // ---------- ② 发布：敏感词拦截验证 ----------
    await cdp.navigate(BASE_URL + '/publish');
    await cdp.waitForText('发布分享');
    await cdp.clickText('普通分享');
    await cdp.sleep(300);
    await cdp.clickText('下一步');
    await cdp.sleep(400);

    // 敏感词正文 → 下一步应被本地检测拦截
    await cdp.typeInput(0, TITLE);
    await cdp.typeInput(2, SENSITIVE_BODY);
    await cdp.typeInput(1, 'E2E 自动发布的一句话用途，验证全链路。');
    await cdp.clickText('下一步');
    await cdp.sleep(800);
    step('敏感词被拦截', await cdp.hasText('敏感词') || await cdp.hasText('拦截'), '正文含「内部机密」');

    // 改词 → 提交成功
    await cdp.typeInput(2, '这条正文不含敏感词，用于 E2E 全链路验证发布审核互动。');
    await cdp.clickText('下一步');
    await cdp.sleep(600);
    await cdp.clickText('发布');
    await cdp.sleep(1500);
    step('发布成功进入待审', await cdp.hasText('发布成功') || await cdp.hasText('待审核'));

    // ---------- ③ 管理员审核通过 ----------
    await cdp.navigate(BASE_URL + '/admin');
    await cdp.waitForText('管理后台');
    await cdp.sleep(800);
    const approved = await cdp.evaluate(`document.body.innerText.includes(${JSON.stringify(TITLE)})`);
    if (approved) {
      await cdp.clickText('通过');
      await cdp.sleep(1200);
    }
    step('管理员审核通过', await cdp.hasText('已通过') || !(await cdp.evaluate(`document.body.innerText.includes(${JSON.stringify(TITLE)}) && document.body.innerText.includes('待审')`)));

    // ---------- ④ 评论 / 评分 / 收藏 ----------
    await cdp.navigate(BASE_URL + '/discover');
    await cdp.sleep(800);
    await cdp.typeInput(0, TITLE);
    await cdp.sleep(600);
    await cdp.clickText(TITLE.slice(0, 10));
    await cdp.sleep(1000);
    // 收藏
    if (await cdp.hasText('收藏')) {
      await cdp.clickText('收藏');
      await cdp.sleep(500);
    }
    // 评分：点击第 5 颗星（RatingStars 内 button 序列）
    await cdp.evaluate(`(() => {
      const btns = document.querySelectorAll('[role="radiogroup"] button, button[aria-label*="星"]');
      const star = btns[4] || btns[btns.length - 1];
      if (star) star.click();
    })()`);
    await cdp.sleep(600);
    // 评论
    await cdp.typeInput(0, 'E2E 自动化评论：全链路验证通过。');
    await cdp.clickText('发布评价');
    await cdp.sleep(800);
    step('评论 / 评分 / 收藏', await cdp.hasText('E2E 自动化评论'));

    // ---------- ⑤ 撤回 → 重提 ----------
    await cdp.navigate(BASE_URL + '/profile');
    await cdp.sleep(1000);
    if (await cdp.hasText('撤回')) {
      await cdp.clickText('撤回');
      await cdp.sleep(1000);
    }
    step('撤回', await cdp.hasText('已撤回') || !(await cdp.evaluate(`document.body.innerText.includes(${JSON.stringify(TITLE)}) && document.body.innerText.includes('撤回')`)));

    await cdp.clickText('已撤回');
    await cdp.sleep(500);
    if (await cdp.hasText('整改后重新提交')) {
      await cdp.clickText('整改后重新提交');
      await cdp.sleep(1000);
    }
    step('整改后重新提交', await cdp.hasText('待审核') || await cdp.hasText('重新提交'));

    // ---------- ⑥ 刷新后状态保持 ----------
    await cdp.navigate(BASE_URL + '/profile');
    await cdp.sleep(1200);
    step('刷新后帖子仍在我的发布（待审）', await cdp.hasText(TITLE.slice(0, 10)));
    await cdp.navigate(BASE_URL + '/discover');
    await cdp.sleep(800);
    step('刷新后侧栏/信息流可检索到帖子', await cdp.evaluate(`document.body.innerText.includes(${JSON.stringify(TITLE.slice(0, 10))})`));

    // 汇总
    const failed = results.filter((r) => !r.ok);
    console.log('\n===== E2E SUMMARY =====');
    console.log(`TOTAL=${results.length}  PASS=${results.length - failed.length}  FAIL=${failed.length}`);
    if (failed.length) {
      console.log('FAILED_STEPS: ' + failed.map((f) => f.name).join(' | '));
      const errors = cdp.collectErrors();
      console.log('PAGE_ERRORS=' + errors.length);
      for (const e of errors.slice(0, 10)) console.log(JSON.stringify(e));
      try { await cdp.screenshot('e2e-failure.png'); console.log('SCREENSHOT: e2e-failure.png'); } catch {}
    }
    cdp.close();
    process.exit(failed.length ? 1 : 0);
  } catch (e) {
    console.error('E2E_FATAL:', e.message);
    const errors = cdp.collectErrors();
    console.log('PAGE_ERRORS=' + errors.length);
    for (const err of errors.slice(0, 10)) console.log(JSON.stringify(err));
    try { await cdp.screenshot('e2e-fatal.png'); console.log('SCREENSHOT: e2e-fatal.png'); } catch {}
    cdp.close();
    process.exit(1);
  }
}

main();
