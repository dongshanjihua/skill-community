/** 数字缩写：1234 -> 1.2k */
export function formatCount(value = 0) {
  const n = Number(value) || 0;
  if (n < 1000) return String(n);
  if (n < 10000) return `${(n / 1000).toFixed(1)}k`;
  return `${(n / 10000).toFixed(1)}w`;
}

/** 评分保留一位小数 */
export function formatRating(value = 0) {
  return (Number(value) || 0).toFixed(1);
}

/** 2026-05-12 -> 05-12 */
export function shortDate(dateStr = '') {
  const parts = String(dateStr).split('-');
  if (parts.length < 3) return dateStr;
  return `${parts[1]}-${parts[2]}`;
}

/** 生成短 id */
export function uid(prefix = 'x') {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
}

/** 今天日期 YYYY-MM-DD */
export function today() {
  const d = new Date();
  const p = (v) => String(v).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

/** 当前时刻 HH:mm */
export function nowTime() {
  const d = new Date();
  const p = (v) => String(v).padStart(2, '0');
  return `${p(d.getHours())}:${p(d.getMinutes())}`;
}
