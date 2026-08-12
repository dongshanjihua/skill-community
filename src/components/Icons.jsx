import React from 'react';

function Svg({ children, size = 20, strokeWidth = 1.7, ...rest }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={strokeWidth}
      strokeLinecap="round"
      strokeLinejoin="round"
      {...rest}
    >
      {children}
    </svg>
  );
}

export const IconHome = (p) => (
  <Svg {...p}>
    <path d="M3 10.5 12 3l9 7.5" />
    <path d="M5.5 9.5V20a1 1 0 0 0 1 1H10v-6h4v6h3.5a1 1 0 0 0 1-1V9.5" />
  </Svg>
);

export const IconSearch = (p) => (
  <Svg {...p}>
    <circle cx="11" cy="11" r="7" />
    <path d="m20 20-3.6-3.6" />
  </Svg>
);

export const IconPlus = (p) => (
  <Svg {...p}>
    <path d="M12 5v14M5 12h14" />
  </Svg>
);

export const IconUser = (p) => (
  <Svg {...p}>
    <circle cx="12" cy="8" r="4" />
    <path d="M4.5 20c1.4-3.5 4.2-5.2 7.5-5.2S18.1 16.5 19.5 20" />
  </Svg>
);

export const IconShield = (p) => (
  <Svg {...p}>
    <path d="M12 3 5 6v6c0 4.2 2.9 7.6 7 9 4.1-1.4 7-4.8 7-9V6l-7-3Z" />
    <path d="m9 12 2 2 4-4" />
  </Svg>
);

export const IconGrid = (p) => (
  <Svg {...p}>
    <rect x="3.5" y="3.5" width="7" height="7" rx="2" />
    <rect x="13.5" y="3.5" width="7" height="7" rx="2" />
    <rect x="3.5" y="13.5" width="7" height="7" rx="2" />
    <rect x="13.5" y="13.5" width="7" height="7" rx="2" />
  </Svg>
);

export const IconRoute = (p) => (
  <Svg {...p}>
    <circle cx="6" cy="6" r="2.5" />
    <circle cx="18" cy="18" r="2.5" />
    <path d="M8.5 6H14a3.5 3.5 0 0 1 0 7h-4a3.5 3.5 0 0 0 0 7h5.5" />
  </Svg>
);

export const IconStar = ({ filled = false, ...p }) => (
  <Svg {...p} fill={filled ? 'currentColor' : 'none'}>
    <path d="m12 3.6 2.6 5.3 5.9.9-4.3 4.1 1 5.8-5.2-2.7-5.2 2.7 1-5.8L3.5 9.8l5.9-.9L12 3.6Z" />
  </Svg>
);

export const IconBookmark = ({ filled = false, ...p }) => (
  <Svg {...p} fill={filled ? 'currentColor' : 'none'}>
    <path d="M6.5 4h11a1 1 0 0 1 1 1v15l-6.5-3.6L5.5 20V5a1 1 0 0 1 1-1Z" />
  </Svg>
);

export const IconEye = (p) => (
  <Svg {...p}>
    <path d="M2.5 12S6 5.8 12 5.8 21.5 12 21.5 12 18 18.2 12 18.2 2.5 12 2.5 12Z" />
    <circle cx="12" cy="12" r="2.8" />
  </Svg>
);

export const IconComment = (p) => (
  <Svg {...p}>
    <path d="M20 15a3 3 0 0 1-3 3H9l-5 3V6a3 3 0 0 1 3-3h10a3 3 0 0 1 3 3v9Z" />
  </Svg>
);

export const IconArrowLeft = (p) => (
  <Svg {...p}>
    <path d="M19 12H5" />
    <path d="m11 6-6 6 6 6" />
  </Svg>
);

export const IconArrowRight = (p) => (
  <Svg {...p}>
    <path d="M5 12h14" />
    <path d="m13 6 6 6-6 6" />
  </Svg>
);

export const IconCheck = (p) => (
  <Svg {...p}>
    <path d="m4.5 12.5 5 5 10-11" />
  </Svg>
);

export const IconClose = (p) => (
  <Svg {...p}>
    <path d="M6 6l12 12M18 6 6 18" />
  </Svg>
);

export const IconDownload = (p) => (
  <Svg {...p}>
    <path d="M12 3.5v11" />
    <path d="m7.5 10.5 4.5 4.5 4.5-4.5" />
    <path d="M4.5 19.5h15" />
  </Svg>
);

export const IconLink = (p) => (
  <Svg {...p}>
    <path d="M10 13.5a4 4 0 0 0 5.7 0l2.8-2.8a4 4 0 0 0-5.7-5.7l-1.4 1.4" />
    <path d="M14 10.5a4 4 0 0 0-5.7 0l-2.8 2.8a4 4 0 1 0 5.7 5.7l1.4-1.4" />
  </Svg>
);

export const IconBook = (p) => (
  <Svg {...p}>
    <path d="M4 5.5A2.5 2.5 0 0 1 6.5 3H19v14H6.5A2.5 2.5 0 0 0 4 19.5v-14Z" />
    <path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H19v4H6.5A2.5 2.5 0 0 1 4 19.5Z" />
  </Svg>
);

export const IconLogin = (p) => (
  <Svg {...p}>
    <path d="M14 3.5h4a2 2 0 0 1 2 2v13a2 2 0 0 1-2 2h-4" />
    <path d="M10 16.5 14.5 12 10 7.5" />
    <path d="M14.5 12H4" />
  </Svg>
);

export const IconLogout = (p) => (
  <Svg {...p}>
    <path d="M10 3.5H6a2 2 0 0 0-2 2v13a2 2 0 0 0 2 2h4" />
    <path d="m16 16.5 4.5-4.5L16 7.5" />
    <path d="M20.5 12H10" />
  </Svg>
);

export const IconBell = (p) => (
  <Svg {...p}>
    <path d="M6 9a6 6 0 1 1 12 0c0 4 1.5 5.5 1.5 5.5h-15S6 13 6 9Z" />
    <path d="M10 18.5a2 2 0 0 0 4 0" />
  </Svg>
);

export const IconList = (p) => (
  <Svg {...p}>
    <path d="M8 6.5h12M8 12h12M8 17.5h12" />
    <circle cx="4.2" cy="6.5" r="1.2" fill="currentColor" stroke="none" />
    <circle cx="4.2" cy="12" r="1.2" fill="currentColor" stroke="none" />
    <circle cx="4.2" cy="17.5" r="1.2" fill="currentColor" stroke="none" />
  </Svg>
);

export const IconDots = (p) => (
  <Svg {...p}>
    <circle cx="5" cy="12" r="1.6" fill="currentColor" stroke="none" />
    <circle cx="12" cy="12" r="1.6" fill="currentColor" stroke="none" />
    <circle cx="19" cy="12" r="1.6" fill="currentColor" stroke="none" />
  </Svg>
);

export const IconSpark = (p) => (
  <Svg {...p}>
    <path d="M12 3.5 13.8 9l5.5 1.8-5.5 1.8L12 18l-1.8-5.4L4.7 10.8 10.2 9 12 3.5Z" />
    <path d="M18.5 16.5 19.2 18.6 21.3 19.3 19.2 20 18.5 22.1 17.8 20 15.7 19.3 17.8 18.6 18.5 16.5Z" />
  </Svg>
);

export const IconFilter = (p) => (
  <Svg {...p}>
    <path d="M4 6h16M7 12h10M10 18h4" />
  </Svg>
);

export const IconInbox = (p) => (
  <Svg {...p}>
    <path d="M4 13.5 6.2 5.6A2 2 0 0 1 8.1 4h7.8a2 2 0 0 1 1.9 1.6L20 13.5" />
    <path d="M4 13.5h4.5l1 2.5h5l1-2.5H20v4.5a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2v-4.5Z" />
  </Svg>
);

/* ------------------------------------------------------------------
 * 分类图标（REQ-P1-03）：8 个分类统一为自绘 SVG，风格对齐 IconSpark/IconShield
 * （24 viewBox、stroke 1.7、round 线帽）。CATEGORY_META.icon 引用这些组件。
 * ------------------------------------------------------------------ */

/** 效率工具：闪电 */
export const IconBolt = (p) => (
  <Svg {...p}>
    <path d="M13 2.5 4.8 13.2H11L10 21.5l8.2-10.7H12L13 2.5Z" />
  </Svg>
);

/** 数据分析：柱状图 */
export const IconChart = (p) => (
  <Svg {...p}>
    <path d="M3.5 20h17" />
    <path d="M6.5 20v-6" />
    <path d="M12 20V7.5" />
    <path d="M17.5 20v-9.5" />
  </Svg>
);

/** 自动化脚本：机器人 */
export const IconRobot = (p) => (
  <Svg {...p}>
    <rect x="5" y="8.5" width="14" height="9.5" rx="2.5" />
    <path d="M12 8.5V6" />
    <path d="M9.5 6h5" />
    <circle cx="9.3" cy="13" r="1.1" />
    <circle cx="14.7" cy="13" r="1.1" />
    <path d="M9.5 16.5h5" />
  </Svg>
);

/** 设计素材：调色盘 */
export const IconPalette = (p) => (
  <Svg {...p}>
    <path d="M12 3.5a8.5 8.5 0 1 0 0 17c1.4 0 2.2-1 2.2-2 0-.9-.7-1.4-.7-2.2 0-1 .9-1.6 2-1.6H18a3 3 0 0 0 3-3c0-4.9-4.1-8.2-9-8.2Z" />
    <circle cx="8" cy="10" r="1.2" fill="currentColor" stroke="none" />
    <circle cx="12.5" cy="7.5" r="1.2" fill="currentColor" stroke="none" />
    <circle cx="16.8" cy="10.2" r="1.2" fill="currentColor" stroke="none" />
  </Svg>
);

/** 文档模板：带折角的文档 + 文字行 */
export const IconDoc = (p) => (
  <Svg {...p}>
    <path d="M6 3.5h7.5L18 8v11.5a1 1 0 0 1-1 1H6a1 1 0 0 1-1-1v-15a1 1 0 0 1 1-1Z" />
    <path d="M13.5 3.5V8H18" />
    <path d="M8.5 12h7M8.5 15.5h7" />
  </Svg>
);

/** 安全合规：盾牌 + 对勾（与 IconShield 区分：圆角盾 + 不同对勾路径） */
export const IconShieldCheck = (p) => (
  <Svg {...p}>
    <path d="M12 3 4.8 6.2v5.2c0 4.6 3.1 7.9 7.2 9.4 4.1-1.5 7.2-4.8 7.2-9.4V6.2L12 3Z" />
    <path d="m8.6 11.6 2.3 2.3 4.5-4.6" />
  </Svg>
);

/** 新人指南：嫩芽 */
export const IconSprout = (p) => (
  <Svg {...p}>
    <path d="M12 20.5v-7.5" />
    <path d="M12 13c0-3.8 2.4-6.4 6.3-6.4 0 3.8-2.4 6.4-6.3 6.4Z" />
    <path d="M12 10.5c0-2.8-1.9-4.6-4.8-4.6 0 2.8 1.9 4.6 4.8 4.6Z" />
  </Svg>
);

/** 兜底图标：未知分类时替代 emoji「📦」 */
export const IconBox = (p) => (
  <Svg {...p}>
    <path d="M3.5 7.5 12 3l8.5 4.5v9L12 21l-8.5-4.5v-9Z" />
    <path d="M3.5 7.5 12 12l8.5-4.5" />
    <path d="M12 12v9" />
  </Svg>
);

/* ------------------------------------------------------------------
 * v2.1 上传 / 媒体图标（需求 B/C）
 * ------------------------------------------------------------------ */

/** 上传：云朵 + 向上箭头 */
export const IconUpload = (p) => (
  <Svg {...p}>
    <path d="M12 15.5V4.5" />
    <path d="m7.5 9 4.5-4.5L16.5 9" />
    <path d="M4 17.5V18.5a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-1" />
  </Svg>
);

/** 重试：循环箭头 */
export const IconRetry = (p) => (
  <Svg {...p}>
    <path d="M19.5 12a7.5 7.5 0 1 1-2.2-5.3" />
    <path d="M19.5 3.5v4h-4" />
  </Svg>
);

/** 播放：三角 */
export const IconPlay = (p) => (
  <Svg {...p}>
    <path d="M7.5 4.5 18.5 12 7.5 19.5v-15Z" />
  </Svg>
);

/** 文件：文档 + 折角 */
export const IconFile = (p) => (
  <Svg {...p}>
    <path d="M6 3.5h7.5L18 8v11.5a1 1 0 0 1-1 1H6a1 1 0 0 1-1-1v-15a1 1 0 0 1 1-1Z" />
    <path d="M13.5 3.5V8H18" />
  </Svg>
);

/** Live：广播信号 */
export const IconLive = (p) => (
  <Svg {...p}>
    <circle cx="12" cy="12" r="1.8" />
    <path d="M8.7 8.7a4.7 4.7 0 0 0 0 6.6" />
    <path d="M15.3 8.7a4.7 4.7 0 0 1 0 6.6" />
    <path d="M5.8 5.8a8.8 8.8 0 0 0 0 12.4" />
    <path d="M18.2 5.8a8.8 8.8 0 0 1 0 12.4" />
  </Svg>
);
