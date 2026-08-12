import { useEffect, useState } from 'react';
import { isSupabaseConfigured } from '../lib/supabaseClient.js';
import { useApp } from '../state/AppContext.jsx';

/**
 * 模拟加载态：进入页面/切换 key 时先展示骨架屏，数据就绪后展示内容。
 * ------------------------------------------------------------
 * v2.5 REQ-V25-03 双轨：
 *   - 真库模式（isSupabaseConfigured=true）：由全局 state.hydrated 驱动。
 *     初值 false → 首次 hydrate 完成前展示骨架屏；HYDRATE 后（含失败兜底）立即关闭，
 *     不再有固定 400-600ms 假加载；切页不闪骨架屏（hydrated 已为 true）。
 *   - 离线演示态（isSupabaseConfigured=false）：保留原固定延时模拟，行为与 v2.4 完全一致。
 * 调用点签名不变：useSimulatedLoading(delay, key)，页面无需感知数据来源。
 * @param {number} [delay=620] 离线演示态的固定延时（毫秒）
 * @param {string} [key='default'] 切换 key 时重新触发骨架屏（离线态生效）
 * @returns {boolean} 是否处于加载态
 */
export function useSimulatedLoading(delay = 620, key = 'default') {
  const { state } = useApp();
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (isSupabaseConfigured) {
      // 真库：骨架屏完全由 hydrate 状态驱动，无固定延时
      setLoading(!state.hydrated);
      return undefined;
    }
    // 离线：原模拟延时
    setLoading(true);
    const timer = setTimeout(() => setLoading(false), delay);
    return () => clearTimeout(timer);
  }, [delay, key, state.hydrated]);

  return loading;
}
