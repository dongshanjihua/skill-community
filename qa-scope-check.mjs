/**
 * QA 静态作用域检查：扫描 src 下所有 .js/.jsx，找出「引用了但作用域内并未声明」的标识符。
 * 用于捕获 StatusPage.jsx:252 那类构建期不报、运行时才炸的 ReferenceError。
 * 仅为 QA 工具，不参与打包（不在 src 下，也未被任何模块 import）。
 */
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { parse } from '@babel/parser';
import _traverse from '@babel/traverse';

const traverse = _traverse.default || _traverse;

const GLOBALS = new Set([
  'window', 'document', 'navigator', 'console', 'setTimeout', 'clearTimeout', 'setInterval',
  'clearInterval', 'requestAnimationFrame', 'cancelAnimationFrame', 'Math', 'JSON', 'Object',
  'Array', 'String', 'Number', 'Boolean', 'Date', 'RegExp', 'Error', 'Promise', 'Map', 'Set',
  'Symbol', 'parseInt', 'parseFloat', 'isNaN', 'isFinite', 'encodeURIComponent',
  'decodeURIComponent', 'undefined', 'NaN', 'Infinity', 'globalThis', 'process', 'structuredClone',
  'localStorage', 'sessionStorage', 'fetch', 'URL', 'Intl',
]);

function walk(dir, out = []) {
  for (const name of readdirSync(dir)) {
    const full = join(dir, name);
    if (statSync(full).isDirectory()) walk(full, out);
    else if (/\.(js|jsx)$/.test(name)) out.push(full);
  }
  return out;
}

const ROOT = process.argv[2] || 'src';

let problems = 0;
for (const file of walk(ROOT)) {
  const code = readFileSync(file, 'utf8');
  const ast = parse(code, {
    sourceType: 'module',
    plugins: ['jsx', 'importMeta', 'topLevelAwait'],
  });

  traverse(ast, {
    ReferencedIdentifier(path) {
      const { name } = path.node;
      if (GLOBALS.has(name)) return;
      // 内置 HTML 标签（<div> 等）不是变量引用
      if (path.node.type === 'JSXIdentifier' && /^[a-z]/.test(name)) return;
      // 注意：不能用 scope.hasBinding —— 它会把「未解析的全局引用」也算成已绑定，
      // 从而漏掉真正的未定义变量。getBinding 只返回真实声明。
      if (path.scope.getBinding(name)) return;
      problems += 1;
      console.log(`❌ ${file}:${path.node.loc.start.line}:${path.node.loc.start.column} -> 未定义标识符 "${name}"`);
    },
  });
}

console.log(problems === 0 ? '✅ 未发现未定义标识符' : `\n共发现 ${problems} 处未定义标识符`);
process.exit(problems === 0 ? 0 : 1);
