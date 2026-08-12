import React from 'react';

const LEVEL_CLASS = {
  thin: 'glass-thin',
  base: 'glass',
  deep: 'glass-deep',
};

export default function GlassPanel({
  children,
  level = 'base',
  radius = 24,
  hover = false,
  className = '',
  style,
  ...rest
}) {
  const cls = [
    LEVEL_CLASS[level] || LEVEL_CLASS.base,
    hover ? 'glass-hover cursor-pointer' : '',
    className,
  ]
    .filter(Boolean)
    .join(' ');

  return (
    <div className={cls} style={{ borderRadius: radius, ...style }} {...rest}>
      {children}
    </div>
  );
}
