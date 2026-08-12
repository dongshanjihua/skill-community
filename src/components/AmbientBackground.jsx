import React from 'react';
import { AMBIENT_PRESETS, radial } from '../theme/ambient.js';

/**
 * 背景呼吸光。故意溢出内容区，制造 MoodOS 的层次感——这是有意设计。
 */
export default function AmbientBackground({ variant = 'home' }) {
  const blobs = AMBIENT_PRESETS[variant] || AMBIENT_PRESETS.home;

  return (
    <div className="pointer-events-none fixed inset-0 overflow-hidden" aria-hidden="true">
      {blobs.map((b, i) => (
        <div
          key={`${variant}-${i}`}
          className="breath absolute rounded-full"
          style={{
            top: b.top,
            left: b.left,
            width: b.size,
            height: b.size,
            backgroundImage: radial(b.tone, b.opacity),
            animationDelay: `${i * 1.8}s`,
          }}
        />
      ))}
    </div>
  );
}
