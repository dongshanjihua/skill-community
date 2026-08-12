import React from 'react';
import ReactDOM from 'react-dom/client';
import { ThemeProvider } from '@mui/material/styles';
import { StyledEngineProvider } from '@mui/material/styles';
import App from './App.jsx';
import { moodTheme } from './theme/moodTheme.js';
import './index.css';

// AuthProvider / AppProvider / BrowserRouter 已在 App.jsx 内统一装配，
// 这里只负责主题与根节点，避免 AppProvider 在 Router 之外调用 useNavigate 崩溃。
ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    {/* injectFirst：让 Tailwind 原子类可以覆盖 MUI 默认样式 */}
    <StyledEngineProvider injectFirst>
      <ThemeProvider theme={moodTheme}>
        <App />
      </ThemeProvider>
    </StyledEngineProvider>
  </React.StrictMode>
);
