import React from 'react';
import CircularProgress from '@mui/material/CircularProgress';
import { Navigate, useLocation } from 'react-router-dom';
import { useAuth } from '../lib/useAuth.jsx';

/** 保护管理员路由；未登录去登录页，非管理员回首页并保留拒绝原因。 */
export default function RequireAdmin({ children }) {
  const { user, loading, isSupabaseConfigured } = useAuth();
  const location = useLocation();

  if (loading) {
    return (
      <div className="flex min-h-[50vh] items-center justify-center">
        <CircularProgress size={30} />
      </div>
    );
  }

  if (!isSupabaseConfigured || !user) {
    return <Navigate to="/login" replace state={{ from: location }} />;
  }

  if (user.role !== 'admin') {
    return <Navigate to="/" replace state={{ accessDenied: true }} />;
  }

  return children;
}
