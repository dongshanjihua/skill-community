/**
 * 背景呼吸光预设。
 * 每个页面 2~3 个径向渐变椭圆，故意溢出内容区制造层次感。
 */

const TONE = {
  cyan: '94,199,217',
  cyanSoft: '122,174,192',
  gold: '240,194,138',
};

export function radial(tone, opacity) {
  const rgb = TONE[tone] || TONE.cyan;
  return `radial-gradient(circle, rgba(${rgb},${opacity}) 0%, rgba(${rgb},0) 70%)`;
}

export const AMBIENT_PRESETS = {
  home: [
    { top: '-16%', left: '-10%', size: 640, tone: 'cyan', opacity: 0.3 },
    { top: '22%', left: '68%', size: 540, tone: 'gold', opacity: 0.22 },
    { top: '72%', left: '4%', size: 500, tone: 'cyanSoft', opacity: 0.26 },
  ],
  discover: [
    { top: '-12%', left: '58%', size: 600, tone: 'cyan', opacity: 0.28 },
    { top: '40%', left: '-14%', size: 520, tone: 'cyanSoft', opacity: 0.24 },
    { top: '82%', left: '62%', size: 460, tone: 'gold', opacity: 0.2 },
  ],
  detail: [
    { top: '-18%', left: '30%', size: 660, tone: 'cyan', opacity: 0.26 },
    { top: '58%', left: '-16%', size: 520, tone: 'gold', opacity: 0.2 },
  ],
  publish: [
    { top: '-14%', left: '-6%', size: 560, tone: 'gold', opacity: 0.24 },
    { top: '30%', left: '74%', size: 580, tone: 'cyan', opacity: 0.28 },
    { top: '86%', left: '18%', size: 420, tone: 'cyanSoft', opacity: 0.22 },
  ],
  profile: [
    { top: '-10%', left: '64%', size: 580, tone: 'gold', opacity: 0.24 },
    { top: '36%', left: '-12%', size: 540, tone: 'cyan', opacity: 0.28 },
  ],
  admin: [
    { top: '-16%', left: '10%', size: 600, tone: 'cyanSoft', opacity: 0.3 },
    { top: '46%', left: '76%', size: 500, tone: 'cyan', opacity: 0.24 },
    { top: '88%', left: '-8%', size: 440, tone: 'gold', opacity: 0.18 },
  ],
  status: [
    { top: '-12%', left: '-8%', size: 520, tone: 'cyan', opacity: 0.26 },
    { top: '24%', left: '80%', size: 520, tone: 'gold', opacity: 0.24 },
    { top: '76%', left: '34%', size: 560, tone: 'cyanSoft', opacity: 0.22 },
  ],
  login: [
    { top: '-20%', left: '20%', size: 720, tone: 'cyan', opacity: 0.32 },
    { top: '52%', left: '66%', size: 520, tone: 'gold', opacity: 0.26 },
    { top: '70%', left: '-16%', size: 480, tone: 'cyanSoft', opacity: 0.24 },
  ],
  demo: [
    { top: '-14%', left: '46%', size: 620, tone: 'gold', opacity: 0.26 },
    { top: '34%', left: '-16%', size: 560, tone: 'cyan', opacity: 0.3 },
    { top: '80%', left: '70%', size: 440, tone: 'cyanSoft', opacity: 0.22 },
  ],
};
