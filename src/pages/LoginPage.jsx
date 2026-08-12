import React, { useEffect, useState } from 'react';
import Alert from '@mui/material/Alert';
import Button from '@mui/material/Button';
import TextField from '@mui/material/TextField';
import ToggleButton from '@mui/material/ToggleButton';
import ToggleButtonGroup from '@mui/material/ToggleButtonGroup';
import { useLocation, useNavigate } from 'react-router-dom';
import GlassPanel from '../components/GlassPanel.jsx';
import { IconLogin, IconUser } from '../components/Icons.jsx';
import { Tag } from '../components/StatusChip.jsx';
import { useAuth } from '../lib/useAuth.jsx';

function friendlyMessage(error) {
  const message = error?.message || '操作失败，请稍后重试。';
  if (/already registered|already exists/i.test(message)) return '该用户名已注册，请直接登录。';
  if (/invalid login credentials/i.test(message)) return '用户名或密码不正确。';
  if (/password.*6|at least 6/i.test(message)) return '密码至少需要 6 位。';
  if (/rate limit/i.test(message)) return '操作太频繁，请稍后再试。';
  return message;
}

export default function LoginPage() {
  const { user, login, register, loading, isSupabaseConfigured } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [mode, setMode] = useState('login');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [message, setMessage] = useState(null);
  const from = location.state?.from?.pathname || '/';
  // v2.5 REQ-V25-01：后端未配置告警只在校验开关开启时渲染 ——
  // dev 模式或显式设置 VITE_SHOW_DEV_WARNINGS='true'；生产构建不渲染演示态残留。
  const showDevWarn = !isSupabaseConfigured && (import.meta.env.DEV || import.meta.env.VITE_SHOW_DEV_WARNINGS === 'true');

  useEffect(() => {
    if (user) navigate(from, { replace: true });
  }, [user, from, navigate]);

  const handleSubmit = async (event) => {
    event.preventDefault();
    setMessage(null);
    setSubmitting(true);
    const result = mode === 'login'
      ? await login(username, password)
      : await register(username, password);
    setSubmitting(false);

    if (result.error) {
      setMessage({ severity: 'error', text: friendlyMessage(result.error) });
      return;
    }

    if (mode === 'register' && !result.data?.session) {
      setMessage({ severity: 'success', text: '注册成功，请使用刚创建的账号登录。' });
      setMode('login');
      return;
    }
    navigate(from, { replace: true });
  };

  return (
    <div className="fade-up mx-auto flex w-full max-w-3xl flex-col gap-5">
      <GlassPanel radius={32} className="p-6 sm:p-10">
        <div className="mx-auto max-w-md text-center">
          <span
            className="mx-auto mb-5 flex h-16 w-16 items-center justify-center rounded-m24 text-2xl font-bold text-white"
            style={{ background: 'linear-gradient(135deg,#7AAEC0 0%,#5EC7D9 100%)' }}
          >
            享
          </span>
          {isSupabaseConfigured ? (
            <Tag tone="cyan">真实账号登录</Tag>
          ) : showDevWarn ? (
            <Tag tone="muted">后端尚未配置</Tag>
          ) : null}
          <h1 className="ink mb-0 mt-4 text-2xl font-bold sm:text-3xl">欢迎来到 Skill 内享</h1>
          <p className="sub mb-0 mt-3 text-sm leading-7">
            使用用户名与密码登录；还没有账号时可直接注册。
          </p>

          {showDevWarn ? (
            <Alert severity="warning" sx={{ mt: 3, borderRadius: '16px', textAlign: 'left' }}>
              后端尚未配置。请先在 .env 中填写 Supabase 项目地址和公开密钥，当前页面仍可正常浏览。
            </Alert>
          ) : null}

          <ToggleButtonGroup
            exclusive
            fullWidth
            size="small"
            value={mode}
            onChange={(_, value) => value && setMode(value)}
            sx={{ mt: 3 }}
          >
            <ToggleButton value="login">登录</ToggleButton>
            <ToggleButton value="register">注册</ToggleButton>
          </ToggleButtonGroup>

          <form className="mt-4 flex flex-col gap-4 text-left" onSubmit={handleSubmit}>
            <TextField
              label="用户名"
              value={username}
              onChange={(event) => setUsername(event.target.value)}
              autoComplete="username"
              helperText="3-32 位字母、数字、下划线或短横线"
              required
            />
            <TextField
              label="密码"
              type="password"
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
              helperText={mode === 'register' ? '至少 6 位' : '请输入你的密码'}
              required
            />
            {message ? <Alert severity={message.severity}>{message.text}</Alert> : null}
            <Button
              type="submit"
              size="large"
              variant="contained"
              startIcon={<IconLogin size={20} />}
              disabled={submitting || loading}
            >
              {submitting ? '处理中…' : mode === 'login' ? '登录' : '创建账号'}
            </Button>
            <Button type="button" sx={{ color: '#3D6E7F' }} onClick={() => navigate('/')}>先逛逛公开内容</Button>
          </form>
        </div>
      </GlassPanel>

      <GlassPanel radius={24} className="flex items-start gap-3 p-6">
        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-m12" style={{ background: 'rgba(122,174,192,0.18)', color: '#2F6274' }}>
          <IconUser size={20} />
        </span>
        <div>
          <p className="ink m-0 text-sm font-semibold">账号说明</p>
          <p className="sub m-0 mt-2 text-[13px] leading-6">
            社区内容公开浏览；发布、收藏、评价与个人中心需要登录。管理员权限由数据库 profiles.role 决定，不能在前端自行切换。
          </p>
        </div>
      </GlassPanel>
    </div>
  );
}
