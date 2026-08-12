/**
 * safeUrl 单元测试（REQ-V26-02）
 * 协议白名单校验：仅放行 https?:// 和 / 开头的相对路径。
 */
import { describe, it, expect } from 'vitest';
import { safeUrl } from './safeUrl.js';

describe('safeUrl 协议白名单（REQ-V26-02）', () => {
  // ---- 合法 URL ----
  it('正常 https URL 原样返回', () => {
    expect(safeUrl('https://example.com/file.zip')).toBe('https://example.com/file.zip');
  });

  it('正常 http URL 原样返回', () => {
    expect(safeUrl('http://cdn.internal/skill.zip')).toBe('http://cdn.internal/skill.zip');
  });

  it('相对路径（/ 开头）原样返回', () => {
    expect(safeUrl('/files/download/123')).toBe('/files/download/123');
  });

  it('仅 / 也放行', () => {
    expect(safeUrl('/')).toBe('/');
  });

  // ---- 危险协议 ----
  it('javascript: 协议降级为 #', () => {
    expect(safeUrl('javascript:alert(1)')).toBe('#');
  });

  it('JavaScript: 大小写混合降级为 #', () => {
    expect(safeUrl('JavaScript:alert(document.cookie)')).toBe('#');
  });

  it('data: 协议降级为 #', () => {
    expect(safeUrl('data:text/html,<script>alert(1)</script>')).toBe('#');
  });

  it('vbscript: 协议降级为 #', () => {
    expect(safeUrl('vbscript:msgbox(1)')).toBe('#');
  });

  it('file: 协议降级为 #', () => {
    expect(safeUrl('file:///etc/passwd')).toBe('#');
  });

  // ---- 边界条件 ----
  it('null 降级为 #', () => {
    expect(safeUrl(null)).toBe('#');
  });

  it('undefined 降级为 #', () => {
    expect(safeUrl(undefined)).toBe('#');
  });

  it('空字符串降级为 #', () => {
    expect(safeUrl('')).toBe('#');
  });

  it('非字符串（数字）降级为 #', () => {
    expect(safeUrl(123)).toBe('#');
  });

  it('非字符串（对象）降级为 #', () => {
    expect(safeUrl({ url: 'https://x.com' })).toBe('#');
  });

  it('空白字符降级为 #', () => {
    expect(safeUrl('   ')).toBe('#');
  });

  // ---- 无协议但非 / 开头 ----
  it('无协议且非 / 开头降级为 #', () => {
    expect(safeUrl('example.com/path')).toBe('#');
  });

  it('// 开头（协议相对 URL）被放行（继承页面 https 协议，非 XSS 向量）', () => {
    // // 开头的 URL 匹配 /^(https?:\/\/|\/)/ 中的 / 分支
    expect(safeUrl('//evil.com/script.js')).toBe('//evil.com/script.js');
  });
});
