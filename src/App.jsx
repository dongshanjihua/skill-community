import React from 'react';
import { BrowserRouter, Navigate, Route, Routes, useLocation } from 'react-router-dom';
import AmbientBackground from './components/AmbientBackground.jsx';
import BottomNav from './components/BottomNav.jsx';
import Footer from './components/Footer.jsx';
import MoreSheet from './components/MoreSheet.jsx';
import RequireAdmin from './components/RequireAdmin.jsx';
import RequireAuth from './components/RequireAuth.jsx';
import ToastHost from './components/ToastHost.jsx';
import TopNav from './components/TopNav.jsx';
import { AuthProvider } from './lib/useAuth.jsx';
import AdminPage from './pages/AdminPage.jsx';
import DetailPage from './pages/DetailPage.jsx';
import DiscoverPage from './pages/DiscoverPage.jsx';
import HomePage from './pages/HomePage.jsx';
import LoginPage from './pages/LoginPage.jsx';
import ProfilePage from './pages/ProfilePage.jsx';
import PublishPage from './pages/PublishPage.jsx';
import { AppProvider } from './state/AppContext.jsx';

export function AppLayout() {
  const location = useLocation();
  const isAuthGate = location.pathname === '/login';
  const backgroundVariant = location.pathname.split('/')[1] || 'home';

  return (
    <div className="relative min-h-screen">
      <AmbientBackground variant={isAuthGate ? 'login' : backgroundVariant} />

      <div className="relative z-10 mx-auto w-full max-w-shell px-3 pb-24 pt-3 sm:px-5 lg:pb-10 lg:pt-4">
        {!isAuthGate && <TopNav />}
        <main className={isAuthGate ? 'flex min-h-[82vh] items-center' : 'mt-4'}>
          <Routes>
            <Route path="/" element={<HomePage />} />
            <Route path="/discover" element={<DiscoverPage />} />
            <Route path="/post/:id" element={<DetailPage />} />
            <Route path="/login" element={<LoginPage />} />
            <Route
              path="/publish"
              element={
                <RequireAuth>
                  <PublishPage />
                </RequireAuth>
              }
            />
            <Route
              path="/profile"
              element={
                <RequireAuth>
                  <ProfilePage />
                </RequireAuth>
              }
            />
            <Route
              path="/admin"
              element={
                <RequireAdmin>
                  <AdminPage />
                </RequireAdmin>
              }
            />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </main>
      </div>

      {!isAuthGate && <BottomNav />}
      {!isAuthGate && <Footer />}
      <MoreSheet />
      <ToastHost />
    </div>
  );
}

/** 应用入口：真实路由、认证上下文与现有 UI 状态上下文在此统一装配。 */
export default function App() {
  return (
    <BrowserRouter basename={import.meta.env.BASE_URL}>
      <AuthProvider>
        <AppProvider>
          <AppLayout />
        </AppProvider>
      </AuthProvider>
    </BrowserRouter>
  );
}
