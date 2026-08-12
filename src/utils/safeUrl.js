/**
 * URL 协议白名单校验 —— 防存储型 XSS（href="javascript:..."）。
 * 仅放行 http: / https: 和 / 开头的相对路径；其余降级为 '#'。
 * @param {string|null|undefined} url
 * @returns {string} 安全 URL 或 '#'
 */
export function safeUrl(url) {
  if (!url || typeof url !== 'string') return '#';
  if (/^(https?:\/\/|\/)/.test(url)) return url;
  return '#';
}
