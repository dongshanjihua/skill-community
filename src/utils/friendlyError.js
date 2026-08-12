/**
 * 将 Supabase / RLS 英文错误映射为用户可理解的中文文案。
 * @param {string|Error|null|undefined} error
 * @returns {string} 中文友好文案
 */
export function friendlyMessage(error) {
  if (!error) return '未知错误';
  const msg = String(error?.message ?? error);
  if (/row-level security/i.test(msg)) return '权限不足，请确认已登录且有操作权限';
  if (/duplicate key/i.test(msg)) return '操作重复，请勿重复提交';
  if (/already exists/i.test(msg)) return '已存在，请勿重复操作';
  if (/JWT|token|expired/i.test(msg)) return '登录已过期，请重新登录';
  if (/network|fetch|timeout/i.test(msg)) return '网络异常，请检查连接后重试';
  if (/sensitive/i.test(msg)) return msg; // 敏感词命中信息直接透传
  return '操作失败，请稍后重试';
}
