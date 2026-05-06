import React from 'react';
import { Dialog, Box, Typography, Button, IconButton } from '@mui/material';
import CloseIcon from '@mui/icons-material/Close';

const ConfirmModal = ({ 
  open, 
  onClose, 
  onConfirm, 
  title, 
  message, 
  confirmText = 'Підтвердити', 
  cancelText = 'Скасувати', 
  danger = false 
}) => {
  return (
    <Dialog 
      open={open} 
      onClose={onClose} 
      maxWidth="xs" 
      fullWidth 
      PaperProps={{ sx: { borderRadius: '24px', p: 1 } }}
    >
      <Box sx={{ p: 3 }}>
        <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 2 }}>
          <Typography variant="h6" sx={{ fontWeight: 800, color: '#151C22' }}>{title}</Typography>
          <IconButton onClick={onClose} size="small" sx={{ color: '#8A94A6', bgcolor: '#F1F5F9', '&:hover': { bgcolor: '#E2E8F0' } }}>
            <CloseIcon fontSize="small" />
          </IconButton>
        </Box>
        <Typography variant="body1" sx={{ color: '#464555', mb: 4 }}>
          {message}
        </Typography>
        <Box sx={{ display: 'flex', justifyContent: 'flex-end', gap: 2 }}>
          <Button 
            onClick={onClose} 
            sx={{ 
              color: '#464555', 
              fontWeight: 700, 
              textTransform: 'none',
              px: 3,
              borderRadius: '16px'
            }}
          >
            {cancelText}
          </Button>
          <Button 
            onClick={() => { onConfirm(); onClose(); }} 
            variant="contained" 
            sx={{ 
              bgcolor: danger ? '#E11D48' : '#3525CD', 
              color: '#FFF', 
              fontWeight: 700, 
              textTransform: 'none', 
              borderRadius: '16px',
              px: 3,
              boxShadow: danger ? '0px 8px 20px rgba(225, 29, 72, 0.25)' : '0px 8px 20px rgba(53, 37, 205, 0.25)',
              '&:hover': { bgcolor: danger ? '#BE123C' : '#2b1eb3' }
            }}
          >
            {confirmText}
          </Button>
        </Box>
      </Box>
    </Dialog>
  );
};

export default ConfirmModal;
