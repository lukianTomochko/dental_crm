import React, { useState } from 'react';
import {
  Dialog, DialogTitle, DialogContent, DialogActions,
  Box, Typography, Button, IconButton, Avatar, Alert,
} from '@mui/material';
import CloseIcon from '@mui/icons-material/Close';
import WarningAmberRoundedIcon from '@mui/icons-material/WarningAmberRounded';

import { useDeleteUserMutation } from '../../features/api/apiSlice';

// ============================================================
//   STYLE TOKENS — kept consistent with CreateUserWizard
// ============================================================
const TEXT_PRIMARY = '#151C22';
const TEXT_MUTED = '#64748B';
const BORDER = '#E2E8F0';
const SOFT_BG = '#F8FAFC';
const DANGER = '#EF4444';
const DANGER_SOFT = '#FEE2E2';
const CARD_RADIUS = 24;

const initialsOf = (fullName = '') => {
  const parts = String(fullName).trim().split(/\s+/).filter(Boolean);
  if (!parts.length) return '?';
  return ((parts[0]?.[0] || '') + (parts[1]?.[0] || '')).toUpperCase();
};

// Role-aware confirmation copy. Doctors carry extra side-effects
// (future-booking cancellation + schedule wipe) so we surface that.
const copyFor = (role) => {
  if (role === 'Doctor') {
    return {
      title: 'Видалити лікаря?',
      message:
        'Ви впевнені, що хочете видалити цього лікаря? Його доступ до системи буде анульовано, ' +
        'а всі майбутні заплановані прийоми будуть автоматично скасовані. ' +
        'Історичні записи (виконані прийоми, рахунки) зберігаються.',
    };
  }
  return {
    title: 'Видалити користувача?',
    message:
      'Ви впевнені, що хочете видалити цього користувача? Його доступ до системи буде анульовано без можливості відновлення.',
  };
};

const DeleteUserModal = ({ open, onClose, user, onDeleted }) => {
  const [deleteUser, { isLoading }] = useDeleteUserMutation();
  const [error, setError] = useState('');

  if (!user) return null;
  const { uid, fullName, role } = user;
  const { title, message } = copyFor(role);

  const handleConfirm = async () => {
    setError('');
    try {
      await deleteUser(uid).unwrap();
      onDeleted?.(user);
      onClose?.();
    } catch (err) {
      const msg = err?.data?.message || err?.error || 'Не вдалося видалити користувача';
      setError(String(msg));
    }
  };

  const handleClose = () => {
    if (isLoading) return;
    setError('');
    onClose?.();
  };

  return (
    <Dialog
      open={open}
      onClose={handleClose}
      maxWidth="xs"
      fullWidth
      PaperProps={{
        sx: { borderRadius: `${CARD_RADIUS}px`, overflow: 'hidden' },
      }}
    >
      <DialogTitle
        sx={{
          display: 'flex', alignItems: 'center', justifyContent: 'space-between',
          px: 3, py: 2.5,
          borderBottom: `1px solid ${BORDER}`,
        }}
      >
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5 }}>
          <Box
            sx={{
              width: 40, height: 40, borderRadius: '50%',
              bgcolor: DANGER_SOFT,
              display: 'flex', alignItems: 'center', justifyContent: 'center',
            }}
          >
            <WarningAmberRoundedIcon sx={{ color: DANGER }} />
          </Box>
          <Typography sx={{ fontWeight: 800, fontSize: 18, color: TEXT_PRIMARY }}>
            {title}
          </Typography>
        </Box>
        <IconButton onClick={handleClose} size="small" disabled={isLoading}>
          <CloseIcon />
        </IconButton>
      </DialogTitle>

      <DialogContent sx={{ p: 3, bgcolor: '#FFFFFF' }}>
        <Box
          sx={{
            display: 'flex', alignItems: 'center', gap: 1.5,
            p: 1.5, mb: 2,
            bgcolor: SOFT_BG,
            border: `1px solid ${BORDER}`,
            borderRadius: '14px',
          }}
        >
          <Avatar
            sx={{
              width: 40, height: 40,
              bgcolor: '#E0E7FF', color: '#4338CA',
              fontWeight: 700, fontSize: 13,
            }}
          >
            {initialsOf(fullName)}
          </Avatar>
          <Box>
            <Typography sx={{ fontWeight: 700, color: TEXT_PRIMARY, fontSize: 14 }}>
              {fullName || '—'}
            </Typography>
            <Typography sx={{ color: TEXT_MUTED, fontSize: 12 }}>
              {role || 'Користувач'}
            </Typography>
          </Box>
        </Box>

        <Typography sx={{ color: TEXT_MUTED, fontSize: 14, lineHeight: 1.6 }}>
          {message}
        </Typography>

        {error && (
          <Alert severity="error" sx={{ mt: 2, borderRadius: '12px' }}>
            {error}
          </Alert>
        )}
      </DialogContent>

      <DialogActions
        sx={{
          px: 3, py: 2,
          bgcolor: SOFT_BG,
          borderTop: `1px solid ${BORDER}`,
          display: 'flex', justifyContent: 'space-between',
        }}
      >
        <Button
          onClick={handleClose}
          disabled={isLoading}
          sx={{ color: TEXT_MUTED, textTransform: 'none', fontWeight: 700 }}
        >
          Скасувати
        </Button>
        <Button
          onClick={handleConfirm}
          disabled={isLoading}
          variant="contained"
          sx={{
            bgcolor: DANGER, color: '#FFF',
            textTransform: 'none', fontWeight: 700, borderRadius: '999px',
            px: 3, boxShadow: '0px 8px 20px rgba(239, 68, 68, 0.25)',
            '&:hover': { bgcolor: '#DC2626' },
          }}
        >
          {isLoading ? 'Видалення…' : 'Видалити'}
        </Button>
      </DialogActions>
    </Dialog>
  );
};

export default DeleteUserModal;
