import React, { useEffect, useState } from 'react';
import Button from '@mui/material/Button';
import Dialog from '@mui/material/Dialog';
import DialogTitle from '@mui/material/DialogTitle';
import DialogContent from '@mui/material/DialogContent';
import DialogActions from '@mui/material/DialogActions';
import TextField from '@mui/material/TextField';
import Alert from '@mui/material/Alert';
import CircularProgress from '@mui/material/CircularProgress';
import { useAuth } from '../lib/useAuth.jsx';
import { useApp } from '../state/AppContext.jsx';
import { updateProfile } from '../data/repository.js';

/**
 * 个人资料编辑 Dialog（REQ-P1-02：轻量认证）。
 * 可编辑 display_name / dept / title / employee_no（用户拍板 Q2：工号可选填）；
 * 保存调 repository.updateProfile，成功后 refreshProfile() 重拉 profiles，
 * 保证发布时 author_dept 快照（触发器）取到最新部门。
 */
export default function ProfileEditDialog({ open, user, onClose }) {
  const { refreshProfile } = useAuth();
  const { showToast } = useApp();
  const [form, setForm] = useState({ display_name: '', dept: '', title: '', employee_no: '' });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!open) return;
    setForm({
      display_name: user?.display_name || user?.username || '',
      dept: user?.dept || '',
      title: user?.title || '',
      employee_no: user?.employee_no || '',
    });
    setError('');
    setSaving(false);
  }, [open, user]);

  const setField = (key) => (e) => setForm((f) => ({ ...f, [key]: e.target.value }));

  const handleSave = async () => {
    if (!user?.id) {
      showToast('未获取到当前用户，请重新登录', 'error');
      return;
    }
    if (!form.display_name.trim()) {
      setError('昵称不能为空');
      return;
    }
    setSaving(true);
    setError('');
    const res = await updateProfile(user.id, {
      display_name: form.display_name.trim(),
      dept: form.dept.trim(),
      title: form.title.trim(),
      employee_no: form.employee_no.trim(),
    });
    setSaving(false);
    if (!res.ok) {
      setError(res.error || '保存失败，请稍后重试');
      return;
    }
    // 重拉 profiles，让 useAuth().user 携带最新部门 / 职位 / 工号
    await refreshProfile();
    showToast('资料已更新', 'success');
    onClose();
  };

  return (
    <Dialog open={open} onClose={onClose} fullWidth maxWidth="sm">
      <DialogTitle sx={{ fontWeight: 700 }}>编辑资料</DialogTitle>
      <DialogContent sx={{ pt: '8px !important' }}>
        <div className="flex flex-col gap-4 pt-2">
          {error ? (
            <Alert severity="error" sx={{ borderRadius: '12px' }}>
              {error}
            </Alert>
          ) : null}
          <TextField
            label="昵称 *"
            fullWidth
            value={form.display_name}
            onChange={setField('display_name')}
            helperText="发布时「系统将自动记录」的分发者取此昵称"
          />
          <TextField
            label="部门"
            fullWidth
            value={form.dept}
            onChange={setField('dept')}
            helperText="填写后参与部门统计与发布作者快照会更准确"
          />
          <TextField
            label="职位"
            fullWidth
            value={form.title}
            onChange={setField('title')}
            helperText="可选，如：高级工程师"
          />
          <TextField
            label="工号"
            fullWidth
            value={form.employee_no}
            onChange={setField('employee_no')}
            helperText="可选填；不填时发布页显示「—」"
          />
        </div>
      </DialogContent>
      <DialogActions sx={{ px: 3, pb: 2.5 }}>
        <Button onClick={onClose} disabled={saving}>
          取消
        </Button>
        <Button variant="contained" color="primary" onClick={handleSave} disabled={saving}>
          {saving ? <CircularProgress size={18} sx={{ mr: 1 }} /> : null}
          保存
        </Button>
      </DialogActions>
    </Dialog>
  );
}
