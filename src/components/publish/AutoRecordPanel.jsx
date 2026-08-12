import React from 'react';
import GlassPanel from '../GlassPanel.jsx';
import { IconInbox } from '../Icons.jsx';

/**
 * 发布页 · 右侧「系统将自动记录」只读面板（REQ-P0-02）
 * 展示分发者 / 部门 / 工号 / 发布时间 / 初始状态 / 下架次数。
 * 工号读取 user.employee_no（用户拍板 Q2：可选填字段），为空显示「—」。
 */
function Row({ label, value, muted = false }) {
  return (
    <div className="flex items-center justify-between gap-3 border-0 border-b border-solid py-2.5 last:border-0" style={{ borderColor: 'rgba(122,174,192,0.18)' }}>
      <span className="sub shrink-0 text-[13px]">{label}</span>
      <span
        className="min-w-0 truncate text-right text-[13px] font-semibold"
        style={{ color: muted ? '#3D6E7F' : '#2F6274' }}
      >
        {value}
      </span>
    </div>
  );
}

export default function AutoRecordPanel({ user }) {
  const dispatcher = user?.display_name || user?.username || '—';
  const dept = user?.dept || '—';
  const employeeNo = user?.employee_no || '—';

  return (
    <GlassPanel radius={24} className="p-5">
      <div className="mb-2 flex items-center gap-2">
        <span style={{ color: '#3D6E7F', display: 'flex' }}>
          <IconInbox size={18} />
        </span>
        <h3 className="ink m-0 text-[15px] font-bold">系统将自动记录</h3>
      </div>
      <p className="sub m-0 mb-2 text-[13px] leading-5">
        发布时系统自动附带以下信息，无需手动填写。
      </p>
      <div className="mt-1">
        <Row label="分发者" value={dispatcher} />
        <Row label="部门" value={dept} />
        <Row label="工号" value={employeeNo} />
        <Row label="发布时间" value="提交时刻自动记录" muted />
        <Row label="初始状态" value="待审核" muted />
        <Row label="下架次数" value="0" muted />
      </div>
    </GlassPanel>
  );
}
