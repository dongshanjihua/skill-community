/**
 * CDP 辅助库（v2.4 REQ-V24-02）
 * ------------------------------------------------------------
 * 基于 Node 内置 WebSocket 连接 Edge headless 的 CDP（默认端口 9223），
 * 从 D:/workbuddy-tmp/cdp-get-errors.mjs 的 WS 模式扩展而来。
 * 提供：connect / send / evaluate / navigate / click / type / waitForText /
 *       collectErrors / screenshot / sleep。
 *
 * 前置：Edge headless 以调试端口启动，例如：
 *   msedge --headless=new --remote-debugging-port=9223 --user-data-dir=/tmp/edge-e2e about:blank
 */
import fs from 'node:fs/promises';

export class CDP {
  constructor(port = 9223) {
    this.port = port;
    this.logs = [];
  }

  async connect() {
    const tabs = await fetch(`http://localhost:${this.port}/json`).then((r) => r.json());
    const tab = (tabs || []).find((t) => t.type === 'page');
    if (!tab) {
      throw new Error('NO PAGE TAB: ' + JSON.stringify((tabs || []).map((t) => ({ type: t.type, url: t.url }))));
    }
    this.tabUrl = tab.url;
    this.ws = new WebSocket(tab.webSocketDebuggerUrl);
    await new Promise((resolve, reject) => {
      this.ws.addEventListener('open', resolve);
      this.ws.addEventListener('error', (e) => reject(new Error('WS_CONNECT_ERR: ' + e.message)));
    });
    this.id = 0;
    this.pending = new Map();
    this.ws.addEventListener('message', (e) => this._onMessage(e));
    await this.send('Runtime.enable');
    await this.send('Page.enable');
    await this.send('Log.enable');
    await this.send('Network.enable');
  }

  _onMessage(e) {
    const msg = JSON.parse(e.data);
    if (msg.id && this.pending.has(msg.id)) {
      this.pending.get(msg.id)(msg.result || msg.error);
      this.pending.delete(msg.id);
      return;
    }
    if (msg.method === 'Runtime.consoleAPICalled' || msg.method === 'Runtime.exceptionThrown' || msg.method === 'Log.entryAdded') {
      let payload;
      if (msg.method === 'Runtime.exceptionThrown') {
        const ed = msg.params.exceptionDetails;
        const stack = (ed.stackTrace?.callFrames || []).slice(0, 5).map((f) => (f.functionName || 'anon') + '@' + f.url + ':' + f.lineNumber).join('\n  ');
        payload = { kind: 'EXCEPTION', text: ed.text, detail: ed.exception?.description || ed.exception?.value || '', stack };
      } else if (msg.method === 'Runtime.consoleAPICalled') {
        const args = (msg.params.args || []).map((a) => a.value ?? a.description ?? a.preview?.description ?? a.type).join(' ');
        payload = { kind: 'console.' + msg.params.type, text: args };
      } else {
        payload = { kind: 'log.' + msg.params.entry?.level, text: msg.params.entry?.text, source: msg.params.entry?.source };
      }
      this.logs.push(payload);
    }
  }

  send(method, params) {
    return new Promise((resolve) => {
      const i = ++this.id;
      this.pending.set(i, resolve);
      this.ws.send(JSON.stringify({ id: i, method, params: params || {} }));
    });
  }

  /** 执行表达式，返回返回值（byValue）；有异常直接抛 */
  async evaluate(expression) {
    const r = await this.send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true });
    if (r.exceptionDetails) {
      throw new Error('EVAL_EXCEPTION: ' + JSON.stringify(r.exceptionDetails));
    }
    return r.result?.value;
  }

  async navigate(url) {
    await this.send('Page.navigate', { url });
    await this.sleep(1500);
  }

  async sleep(ms) {
    return new Promise((r) => setTimeout(r, ms));
  }

  /** 点击匹配 selector 的第一个元素 */
  async click(selector) {
    const ok = await this.evaluate(`(() => {
      const el = document.querySelector(${JSON.stringify(selector)});
      if (!el) return false;
      el.click();
      return true;
    })()`);
    if (!ok) throw new Error('CLICK_MISSING: ' + selector);
    await this.sleep(350);
  }

  /** 以原生 setter 填 input/textarea 并触发 input 事件（兼容 React 受控组件） */
  async type(selector, text) {
    const ok = await this.evaluate(`(() => {
      const el = document.querySelector(${JSON.stringify(selector)});
      if (!el) return false;
      const proto = el.tagName === 'TEXTAREA' ? window.HTMLTextAreaElement.prototype : window.HTMLInputElement.prototype;
      const setter = Object.getOwnPropertyDescriptor(proto, 'value').set;
      setter.call(el, ${JSON.stringify(text)});
      el.dispatchEvent(new Event('input', { bubbles: true }));
      return true;
    })()`);
    if (!ok) throw new Error('TYPE_MISSING: ' + selector);
    await this.sleep(250);
  }

  /** 按文档顺序填第 index 个 input/textarea（MUI 表单无稳定 placeholder 时使用） */
  async typeInput(index, text) {
    const ok = await this.evaluate(`(() => {
      const els = document.querySelectorAll('input, textarea');
      const el = els[${index}];
      if (!el) return false;
      const proto = el.tagName === 'TEXTAREA' ? window.HTMLTextAreaElement.prototype : window.HTMLInputElement.prototype;
      const setter = Object.getOwnPropertyDescriptor(proto, 'value').set;
      setter.call(el, ${JSON.stringify(text)});
      el.dispatchEvent(new Event('input', { bubbles: true }));
      return true;
    })()`);
    if (!ok) throw new Error('TYPE_INPUT_MISSING index=' + index);
    await this.sleep(250);
  }

  /** 点击 textContent 包含目标文案的按钮/链接/role=button */
  async clickText(text) {
    const ok = await this.evaluate(`(() => {
      const nodes = document.querySelectorAll('button, a, [role="button"]');
      for (const el of nodes) {
        if (el.textContent.includes(${JSON.stringify(text)})) { el.click(); return true; }
      }
      return false;
    })()`);
    if (!ok) throw new Error('CLICK_TEXT_MISSING: ' + text);
    await this.sleep(350);
  }

  /** 等待 body 文本包含目标文案（轮询） */
  async waitForText(text, timeout = 15000) {
    const start = Date.now();
    while (Date.now() - start < timeout) {
      const found = await this.evaluate(`document.body.innerText.includes(${JSON.stringify(text)})`);
      if (found) return true;
      await this.sleep(300);
    }
    throw new Error('WAIT_TEXT_TIMEOUT: ' + text);
  }

  /** 断言 body 文本包含（立即，用于最终汇总） */
  async hasText(text) {
    return this.evaluate(`document.body.innerText.includes(${JSON.stringify(text)})`);
  }

  collectErrors() {
    return this.logs.filter((l) => l.kind === 'EXCEPTION' || l.kind === 'console.error' || l.kind.startsWith('log.error'));
  }

  async screenshot(path) {
    const r = await this.send('Page.captureScreenshot', { format: 'png' });
    if (r?.data) await fs.writeFile(path, Buffer.from(r.data, 'base64'));
  }

  close() {
    try { this.ws?.close(); } catch {}
  }
}
