import React, { useState } from 'react';
import { IconStar } from './Icons.jsx';

/**
 * 星级组件。只读时展示平均分；可交互时点击即选中，并用文字表达「你给了 N 星」。
 */
export default function RatingStars({
  value = 0,
  onChange,
  readOnly = false,
  size = 20,
  showText = false,
  disabled = false,
}) {
  const [hover, setHover] = useState(0);
  const shown = hover || value;

  return (
    <div className="flex items-center gap-2">
      <div className="flex items-center gap-0.5" onMouseLeave={() => setHover(0)}>
        {[1, 2, 3, 4, 5].map((n) => {
          const filled = n <= Math.round(shown);
          const interactive = !readOnly && !disabled;
          return (
            <button
              key={n}
              type="button"
              disabled={!interactive}
              aria-label={`${n} 星`}
              onMouseEnter={() => interactive && setHover(n)}
              onClick={() => interactive && onChange && onChange(n)}
              className={`border-0 bg-transparent p-0 leading-none transition-transform ${
                interactive ? 'cursor-pointer hover:scale-110' : 'cursor-default'
              } ${disabled ? 'opacity-45' : ''}`}
              style={{ color: filled ? '#F0C28A' : 'rgba(61,110,127,0.35)' }}
            >
              <IconStar filled={filled} size={size} />
            </button>
          );
        })}
      </div>
      {showText ? (
        <span className="text-sm sub">
          {value ? `你给了 ${value} 星` : disabled ? '登录后可评分' : '点击星星打分'}
        </span>
      ) : null}
    </div>
  );
}
