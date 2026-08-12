import { createTheme } from '@mui/material/styles';

export const MOOD = {
  bg: '#E3F4F8',
  ink: '#1F1F1F',
  sub: '#3D6E7F',
  cyan: '#7AAEC0',
  cyanDeep: '#5EC7D9',
  gold: '#F0C28A',
  danger: '#D2705F',
  success: '#5FA98C',
  warning: '#D6A24A',
  glass: 'rgba(255,255,255,0.72)',
  stroke: 'rgba(255,255,255,0.60)',
  shadow: '0 10px 28px rgba(0,0,0,0.12)',
};

export const FONT_STACK = [
  'Sarasa Gothic SC',
  'Sarasa Gothic',
  'PingFang SC',
  'Microsoft YaHei',
  'Hiragino Sans GB',
  'system-ui',
  '-apple-system',
  'Segoe UI',
  'sans-serif',
].join(',');

export const moodTheme = createTheme({
  palette: {
    mode: 'light',
    primary: { main: MOOD.cyan, dark: '#5F94A8', light: '#A6CDDA', contrastText: '#FFFFFF' },
    secondary: { main: MOOD.gold, dark: '#D9A868', light: '#F7DDBC', contrastText: '#1F1F1F' },
    success: { main: MOOD.success },
    warning: { main: MOOD.warning },
    error: { main: MOOD.danger },
    text: { primary: MOOD.ink, secondary: MOOD.sub },
    background: { default: MOOD.bg, paper: 'rgba(255,255,255,0.84)' },
    divider: 'rgba(122,174,192,0.28)',
  },
  shape: { borderRadius: 16 },
  typography: {
    fontFamily: FONT_STACK,
    h1: { fontSize: '2rem', fontWeight: 700, letterSpacing: '0.01em' },
    h2: { fontSize: '1.5rem', fontWeight: 700 },
    h3: { fontSize: '1.25rem', fontWeight: 600 },
    button: { textTransform: 'none', fontWeight: 600 },
    body2: { color: MOOD.sub },
  },
  components: {
    MuiButton: {
      defaultProps: { disableElevation: true },
      styleOverrides: {
        root: { borderRadius: 999, paddingLeft: 18, paddingRight: 18 },
        containedPrimary: {
          background: 'linear-gradient(135deg, #7AAEC0 0%, #5EC7D9 100%)',
          color: '#FFFFFF',
          boxShadow: '0 8px 20px rgba(94,199,217,0.30)',
          '&:hover': { background: 'linear-gradient(135deg, #6BA1B4 0%, #4FB9CC 100%)' },
        },
        containedSecondary: {
          background: 'linear-gradient(135deg, #F0C28A 0%, #F5D6AC 100%)',
          color: '#1F1F1F',
          boxShadow: '0 8px 20px rgba(240,194,138,0.34)',
        },
        outlinedPrimary: {
          borderColor: 'rgba(122,174,192,0.6)',
          background: 'rgba(255,255,255,0.5)',
          '&:hover': { background: 'rgba(255,255,255,0.78)', borderColor: MOOD.cyan },
        },
      },
    },
    MuiChip: {
      styleOverrides: {
        root: { borderRadius: 999, fontWeight: 500 },
      },
    },
    MuiOutlinedInput: {
      styleOverrides: {
        root: {
          borderRadius: 16,
          background: 'rgba(255,255,255,0.66)',
          backdropFilter: 'blur(10px)',
          '& fieldset': { borderColor: 'rgba(122,174,192,0.34)' },
          '&:hover fieldset': { borderColor: 'rgba(122,174,192,0.62)' },
        },
      },
    },
    MuiPaper: {
      styleOverrides: {
        root: { backgroundImage: 'none' },
        rounded: { borderRadius: 20 },
      },
    },
    MuiDialog: {
      styleOverrides: {
        paper: {
          borderRadius: 24,
          background: 'rgba(255,255,255,0.9)',
          backdropFilter: 'blur(24px)',
          border: '1px solid rgba(255,255,255,0.7)',
        },
      },
    },
    MuiTab: {
      styleOverrides: {
        root: { textTransform: 'none', fontWeight: 600, minHeight: 44 },
      },
    },
    MuiTooltip: {
      styleOverrides: {
        tooltip: { background: 'rgba(31,31,31,0.86)', borderRadius: 10, fontSize: 12 },
      },
    },
  },
});
