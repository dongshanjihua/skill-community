import React from 'react';
import GlassPanel from '../GlassPanel.jsx';
import { IconShieldCheck } from '../Icons.jsx';

/**
 * 发布页 · 右下「发布须知」面板（REQ-P0-02）
 * 多条发布提示 + 底部「发布/修改/下载/删除/下架均记日志」固定说明。
 * 文案为 PRD 草拟占位，参考站截图到位后仅微调文案、不重做 IA。
 */
const NOTICE_ITEMS = [
  '内容须为可公开分享的技能或经验，不得包含内部机密、客户个人信息等敏感内容。',
  '分享他人作品请注明来源与可靠性；作者本人发布的 Skill 可长期跟进答疑。',
  '标题与分类请尽量准确，方便同事检索；正文建议分点书写，便于阅读。',
  '提交后进入待审核队列，管理员通过后才会对全员可见。',
  '仅经验贴不需要附带 Skill 文件；获取链接与资源包均为社区导航，社区不代为安装运行。',
  '请勿上传涉密文件；大文件建议放内网盘后贴链接，避免公开链接泄露敏感资料。',
];

export default function PublishNoticePanel() {
  return (
    <GlassPanel radius={24} className="p-5">
      <div className="mb-2 flex items-center gap-2">
        <span style={{ color: '#2F6274', display: 'flex' }}>
          <IconShieldCheck size={18} />
        </span>
        <h3 className="ink m-0 text-[15px] font-bold">发布须知</h3>
      </div>
      <ul className="m-0 space-y-2 pl-0" style={{ listStyle: 'none' }}>
        {NOTICE_ITEMS.map((item, i) => (
          <li key={i} className="flex gap-2 text-[13px] leading-5">
            <span className="sub mt-0.5 shrink-0 font-bold">{i + 1}.</span>
            <span className="sub">{item}</span>
          </li>
        ))}
      </ul>
      <p
        className="mb-0 mt-3 border-0 border-t border-solid pt-2.5 text-[12px] leading-5"
        style={{ borderColor: 'rgba(122,174,192,0.4)', color: '#2F6274' }}
      >
        发布 / 修改 / 下载 / 删除 / 下架均记日志。
      </p>
    </GlassPanel>
  );
}
