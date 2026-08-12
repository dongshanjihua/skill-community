/**
 * vitest 全局 setup（v2.4 REQ-V24-01）
 * ------------------------------------------------------------
 * 说明：本环境以 node + MemoryRouter 语义冒烟（无需 jsdom）；
 * 若后续切换到 jsdom 环境，此文件负责 mock jsdom 缺失 API：
 * - matchMedia（MUI 响应式断点依赖）
 * - scrollTo / ResizeObserver / IntersectionObserver
 * - URL.createObjectURL / revokeObjectURL（上传预览）
 */
if (typeof window !== 'undefined') {
  // matchMedia
  if (!window.matchMedia) {
    window.matchMedia = (query) => ({
      matches: false,
      media: query,
      onchange: null,
      addListener: () => {},
      removeListener: () => {},
      addEventListener: () => {},
      removeEventListener: () => {},
      dispatchEvent: () => false,
    });
  }

  // scrollTo
  if (!window.scrollTo) {
    window.scrollTo = () => {};
  }

  // ResizeObserver
  if (!window.ResizeObserver) {
    window.ResizeObserver = class ResizeObserver {
      constructor(callback) {
        this.callback = callback;
      }
      observe() {}
      unobserve() {}
      disconnect() {}
    };
  }

  // IntersectionObserver
  if (!window.IntersectionObserver) {
    window.IntersectionObserver = class IntersectionObserver {
      constructor(callback) {
        this.callback = callback;
      }
      observe() {}
      unobserve() {}
      disconnect() {}
      takeRecords() {
        return [];
      }
    };
  }

  // URL.createObjectURL / revokeObjectURL（jsdom 不实现）
  if (!URL.createObjectURL) {
    URL.createObjectURL = () => 'blob:mock';
    URL.revokeObjectURL = () => {};
  }

  // localStorage 兜底（jsdom 已有，这里确保可用）
  try {
    window.localStorage.setItem('__vitest_probe__', '1');
    window.localStorage.removeItem('__vitest_probe__');
  } catch (e) {
    const store = {};
    window.localStorage = {
      getItem: (k) => (k in store ? store[k] : null),
      setItem: (k, v) => { store[k] = String(v); },
      removeItem: (k) => { delete store[k]; },
      clear: () => { for (const k of Object.keys(store)) delete store[k]; },
      key: (i) => Object.keys(store)[i] ?? null,
      get length() { return Object.keys(store).length; },
    };
  }
}
