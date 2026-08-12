import React, { useState } from 'react';
import Dialog from '@mui/material/Dialog';
import DialogTitle from '@mui/material/DialogTitle';
import DialogContent from '@mui/material/DialogContent';
import DialogActions from '@mui/material/DialogActions';
import Button from '@mui/material/Button';
import { HOME_SAFETY_NOTE } from '../data/constants.js';

/**
 * 页面底部通栏组件。
 * 展示社区标识 + 版本号 +「社区安全与边界说明」链接（点击展开 MUI Dialog）。
 * 内容复用 HOME_SAFETY_NOTE 常量。
 */
export default function Footer() {
  const [open, setOpen] = useState(false);

  return (
    <>
      <footer
        className="mt-8 border-0 border-t border-solid py-4 text-center"
        style={{ borderColor: 'rgba(122,174,192,0.24)' }}
      >
        <p className="sub m-0 text-[12px] leading-5">
          Skill 内享 · 内部社区 · v2.6
          <button
            type="button"
            onClick={() => setOpen(true)}
            className="ml-2 cursor-pointer border-0 bg-transparent p-0 text-[12px] underline"
            style={{ color: '#3D6E7F' }}
          >
            社区安全与边界说明
          </button>
        </p>
      </footer>

      <Dialog open={open} onClose={() => setOpen(false)} fullWidth maxWidth="sm">
        <DialogTitle sx={{ fontWeight: 700 }}>社区安全与边界说明</DialogTitle>
        <DialogContent>
          <p className="sub m-0 text-sm leading-6">{HOME_SAFETY_NOTE}</p>
        </DialogContent>
        <DialogActions sx={{ px: 3, pb: 2.5 }}>
          <Button onClick={() => setOpen(false)}>知道了</Button>
        </DialogActions>
      </Dialog>
    </>
  );
}
