/**
 * QA 专用 vitest 配置：只跑 qa-fixture 下的 *.qacheck.jsx，
 * 与工程师的 src/**\/*.test.* 完全隔离（默认 `vitest run` 不会捞到这些文件，
 * 因此不会污染 75 用例的基线）。
 */
import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  cacheDir: 'node_modules/.vite-qa-vitest',
  test: {
    include: ['qa-fixture/**/*.qacheck.jsx'],
  },
});
