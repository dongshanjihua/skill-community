/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  // Preflight 关闭：避免与 MUI 基础样式互相覆盖，统一在 index.css 中做最小化 reset。
  corePlugins: {
    preflight: false,
  },
  theme: {
    extend: {
      colors: {
        mood: {
          bg: '#E3F4F8',
          ink: '#1F1F1F',
          sub: '#3D6E7F',
          cyan: '#7AAEC0',
          cyanDeep: '#5EC7D9',
          gold: '#F0C28A',
          line: 'rgba(122,174,192,0.28)',
        },
      },
      borderRadius: {
        m12: '12px',
        m16: '16px',
        m20: '20px',
        m24: '24px',
        m32: '32px',
      },
      boxShadow: {
        glass: '0 10px 28px rgba(0,0,0,0.12)',
        glassSoft: '0 6px 18px rgba(31,31,31,0.08)',
        glassLift: '0 16px 40px rgba(31,31,31,0.16)',
      },
      fontFamily: {
        mood: [
          'Sarasa Gothic SC',
          'Sarasa Gothic',
          'PingFang SC',
          'Microsoft YaHei',
          'Hiragino Sans GB',
          'system-ui',
          '-apple-system',
          'Segoe UI',
          'sans-serif',
        ],
      },
      maxWidth: {
        shell: '1120px',
      },
    },
  },
  plugins: [],
};
