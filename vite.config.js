import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  base: '/skill-community/',
  plugins: [react()],
  // 沙箱环境禁用文件系统缓存：避免 node_modules/.vite-temp 临时文件创建/清理触发删除拦截
  cacheDir: false,
  server: {
    port: 5173,
    open: false,
  },
  build: {
    outDir: 'dist',
    sourcemap: false,
  },
  test: {
    environment: 'node',
    setupFiles: './src/test/setup.js',
  },
});
