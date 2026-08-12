import React from 'react';
import Snackbar from '@mui/material/Snackbar';
import Alert from '@mui/material/Alert';
import { useApp } from '../state/AppContext.jsx';

export default function ToastHost() {
  const { state, dispatch } = useApp();
  const { open, message, severity } = state.toast;

  return (
    <Snackbar
      open={open}
      autoHideDuration={2600}
      onClose={() => dispatch({ type: 'CLOSE_TOAST' })}
      anchorOrigin={{ vertical: 'top', horizontal: 'center' }}
    >
      <Alert
        severity={severity}
        variant="filled"
        onClose={() => dispatch({ type: 'CLOSE_TOAST' })}
        sx={{
          borderRadius: '16px',
          boxShadow: '0 10px 28px rgba(0,0,0,0.18)',
          fontWeight: 600,
          alignItems: 'center',
        }}
      >
        {message}
      </Alert>
    </Snackbar>
  );
}
