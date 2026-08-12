import React from 'react';

/**
 * 发布页 · 步骤 1：发布类型 3 选项卡（REQ-P0-02）
 * 普通分享 / 作者本人发布与维护 / 仅经验贴，各带 1-2 行说明文字。
 * 纯受控组件：value + onChange（value 为 publishType 枚举）。
 */
export const PUBLISH_TYPES = [
  {
    value: 'share',
    label: '普通分享',
    desc: '分享他人或来源不明的 Skill，请注明来源与可靠性，方便大家评估后使用。',
  },
  {
    value: 'author-maintained',
    label: '作者本人发布与维护',
    desc: '本人开发并维护的 Skill，可长期跟进答疑；后续可加「作者本人维护」徽标。',
  },
  {
    value: 'experience-only',
    label: '仅经验贴',
    desc: '纯经验分享、不带 Skill 文件，适合沉淀方法论与踩坑记录。',
  },
];

/** 发布类型 → 展示名（供确认页与记录面板复用） */
export function publishTypeLabel(value) {
  const found = PUBLISH_TYPES.find((t) => t.value === value);
  return found ? found.label : '普通分享';
}

export default function PublishTypeTabs({ value, onChange }) {
  return (
    <div className="flex flex-col gap-3">
      {PUBLISH_TYPES.map((t) => {
        const active = value === t.value;
        return (
          <button
            key={t.value}
            type="button"
            onClick={() => onChange(t.value)}
            className="cursor-pointer rounded-m20 border-0 px-5 py-4 text-left transition-all"
            style={{
              background: active ? 'rgba(122,174,192,0.20)' : 'rgba(255,255,255,0.56)',
              boxShadow: active
                ? 'inset 0 0 0 1.5px rgba(122,174,192,0.55)'
                : 'inset 0 0 0 1px rgba(255,255,255,0.6)',
            }}
          >
            <span
              className="flex items-center justify-between gap-2"
              style={{ color: active ? '#2F6274' : '#3D6E7F' }}
            >
              <span className="text-[15px] font-bold">{t.label}</span>
              {active ? (
                <span
                  className="rounded-full px-2 py-0.5 text-[11px] font-semibold"
                  style={{ background: 'rgba(122,174,192,0.3)', color: '#2F6274' }}
                >
                  已选择
                </span>
              ) : null}
            </span>
            <span className="sub mt-1.5 block text-[13px] leading-6">{t.desc}</span>
          </button>
        );
      })}
    </div>
  );
}
