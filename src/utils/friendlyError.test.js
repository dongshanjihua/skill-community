/**
 * friendlyError 单元测试（REQ-V26-06）
 * 将 Supabase/RLS 英文错误映射为中文友好文案。
 */
import { describe, it, expect } from 'vitest';
import { friendlyMessage } from './friendlyError.js';

describe('friendlyMessage 错误映射（REQ-V26-06）', () => {
  // ---- RLS 拒绝 ----
  it('row-level security → 权限不足', () => {
    const msg = friendlyMessage(new Error('new row violates row-level security policy'));
    expect(msg).toBe('权限不足，请确认已登录且有操作权限');
  });

  it('ROW-LEVEL SECURITY（大写）同样命中', () => {
    const msg = friendlyMessage('ROW-LEVEL SECURITY VIOLATION');
    expect(msg).toBe('权限不足，请确认已登录且有操作权限');
  });

  // ---- 重复操作 ----
  it('duplicate key → 操作重复', () => {
    const msg = friendlyMessage('duplicate key value violates unique constraint');
    expect(msg).toBe('操作重复，请勿重复提交');
  });

  it('already exists → 已存在', () => {
    const msg = friendlyMessage('Resource already exists');
    expect(msg).toBe('已存在，请勿重复操作');
  });

  // ---- JWT/登录过期 ----
  it('JWT expired → 登录过期', () => {
    const msg = friendlyMessage('JWT token has expired');
    expect(msg).toBe('登录已过期，请重新登录');
  });

  it('token 相关也命中', () => {
    const msg = friendlyMessage('invalid token');
    expect(msg).toBe('登录已过期，请重新登录');
  });

  // ---- 网络异常 ----
  it('network error → 网络异常', () => {
    const msg = friendlyMessage('network error');
    expect(msg).toBe('网络异常，请检查连接后重试');
  });

  it('fetch failed → 网络异常', () => {
    const msg = friendlyMessage('fetch failed');
    expect(msg).toBe('网络异常，请检查连接后重试');
  });

  it('timeout → 网络异常', () => {
    const msg = friendlyMessage('Request timeout');
    expect(msg).toBe('网络异常，请检查连接后重试');
  });

  // ---- 敏感词透传 ----
  it('sensitive 关键字命中直接透传原文（英文敏感词）', () => {
    const msg = friendlyMessage('contains sensitive word violation');
    expect(msg).toBe('contains sensitive word violation');
  });

  // ---- 未知错误兜底 ----
  it('未知错误 → 兜底文案', () => {
    const msg = friendlyMessage('some unknown error');
    expect(msg).toBe('操作失败，请稍后重试');
  });

  // ---- 边界条件 ----
  it('null/undefined error → 未知错误', () => {
    expect(friendlyMessage(null)).toBe('未知错误');
    expect(friendlyMessage(undefined)).toBe('未知错误');
  });

  it('空字符串 error → 未知错误', () => {
    expect(friendlyMessage('')).toBe('未知错误');
  });

  it('Error 对象提取 .message', () => {
    const e = new Error('row-level security policy violation');
    expect(friendlyMessage(e)).toBe('权限不足，请确认已登录且有操作权限');
  });

  it('无 .message 的 Error-like 对象走 String', () => {
    expect(friendlyMessage({})).toBe('操作失败，请稍后重试');
  });
});
