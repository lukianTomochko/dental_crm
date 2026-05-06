import React, { useEffect, useState } from 'react';
import {
  Box,
  Button,
  CircularProgress,
  Dialog,
  DialogContent,
  IconButton,
  Stack,
  TextField,
  Typography,
} from '@mui/material';
import CloseIcon from '@mui/icons-material/Close';

import {
  useCreateRoomMutation,
  useUpdateRoomMutation,
} from '../../features/api/apiSlice';

const PRIMARY = '#3525CD';
const TEXT_PRIMARY = '#151C22';
const SOFT = '#EEF2FF';

// `RoomNumber` is VARCHAR(3) on the SQL side, so we mirror the same
// constraint client-side to give immediate feedback.
const validate = ({ number, floor }) => {
  const errs = {};
  const n = (number || '').trim();
  if (!n) errs.number = 'Введіть номер/назву кабінету';
  else if (n.length > 3) errs.number = 'Не більше 3 символів';
  if (floor !== '' && floor !== null && floor !== undefined) {
    const f = Number(floor);
    if (!Number.isFinite(f) || f < 0) errs.floor = 'Невалідний поверх';
  }
  return errs;
};

const EMPTY = { number: '', floor: '' };

/**
 * Reusable Add/Edit room modal. Pass `room` to switch into edit mode.
 * `onSaved(message)` lets the host page raise its toast.
 */
const RoomModal = ({ open, mode = 'create', clinicId, room = null, onClose, onSaved }) => {
  const isEdit = mode === 'edit';
  const [createRoom, { isLoading: isCreating }] = useCreateRoomMutation();
  const [updateRoom, { isLoading: isUpdating }] = useUpdateRoomMutation();

  const [form, setForm] = useState(EMPTY);
  const [errors, setErrors] = useState({});
  const [serverError, setServerError] = useState('');

  // (Re)hydrate whenever the modal opens or the target room changes.
  useEffect(() => {
    if (!open) return;
    setErrors({});
    setServerError('');
    if (isEdit && room) {
      setForm({
        number: room.name || '',
        floor: room.floor === null || room.floor === undefined ? '' : String(room.floor),
      });
    } else {
      setForm(EMPTY);
    }
  }, [open, isEdit, room]);

  const set = (field) => (e) => setForm((f) => ({ ...f, [field]: e.target.value }));

  const submit = async () => {
    const errs = validate(form);
    setErrors(errs);
    if (Object.keys(errs).length > 0) return;

    const payload = {
      number: form.number.trim(),
      floor: form.floor === '' ? null : Number(form.floor),
    };

    try {
      if (isEdit) {
        await updateRoom({ clinicId, roomId: room.id, ...payload }).unwrap();
        onSaved?.('Кабінет оновлено');
      } else {
        await createRoom({ clinicId, ...payload }).unwrap();
        onSaved?.('Кабінет додано');
      }
      onClose?.();
    } catch (err) {
      const msg = err?.data?.message || 'Не вдалося зберегти кабінет';
      setServerError(Array.isArray(msg) ? msg.join('; ') : String(msg));
    }
  };

  const saving = isCreating || isUpdating;

  return (
    <Dialog
      open={open}
      onClose={saving ? undefined : onClose}
      fullWidth
      maxWidth="xs"
      PaperProps={{ sx: { borderRadius: 4, p: 1 } }}
    >
      <DialogContent sx={{ p: 3 }}>
        <Stack direction="row" alignItems="center" justifyContent="space-between" sx={{ mb: 2 }}>
          <Typography sx={{ fontWeight: 800, fontSize: 22, color: TEXT_PRIMARY }}>
            {isEdit ? 'Редагувати кабінет' : 'Додати кабінет'}
          </Typography>
          <IconButton onClick={onClose} disabled={saving}>
            <CloseIcon />
          </IconButton>
        </Stack>

        <Stack spacing={2}>
          <Box>
            <Typography sx={{ fontSize: 13, fontWeight: 600, color: TEXT_PRIMARY, mb: 0.5 }}>
              Номер / назва
            </Typography>
            <TextField
              size="small"
              fullWidth
              placeholder="№1, A2, ..."
              value={form.number}
              onChange={set('number')}
              error={Boolean(errors.number)}
              helperText={errors.number}
              inputProps={{ maxLength: 3 }}
              sx={chipInputSx}
            />
          </Box>

          <Box>
            <Typography sx={{ fontSize: 13, fontWeight: 600, color: TEXT_PRIMARY, mb: 0.5 }}>
              Поверх
            </Typography>
            <TextField
              size="small"
              fullWidth
              type="number"
              placeholder="1"
              value={form.floor}
              onChange={set('floor')}
              error={Boolean(errors.floor)}
              helperText={errors.floor}
              inputProps={{ min: 0 }}
              sx={chipInputSx}
            />
          </Box>

          {serverError && (
            <Typography sx={{ color: '#DC2626', fontSize: 13 }}>{serverError}</Typography>
          )}
        </Stack>

        <Stack direction="row" justifyContent="flex-end" spacing={1.5} sx={{ mt: 3 }}>
          <Button onClick={onClose} disabled={saving} sx={{ color: PRIMARY, textTransform: 'none', fontWeight: 700 }}>
            Скасувати
          </Button>
          <Button
            onClick={submit}
            disabled={saving}
            startIcon={saving ? <CircularProgress size={16} sx={{ color: '#fff' }} /> : null}
            sx={{
              bgcolor: PRIMARY,
              color: '#fff',
              borderRadius: '999px',
              textTransform: 'none',
              fontWeight: 700,
              px: 3,
              py: 1.1,
              '&:hover': { bgcolor: '#2C1FB0' },
              '&.Mui-disabled': { bgcolor: PRIMARY, color: '#fff', opacity: 0.55 },
            }}
          >
            {isEdit ? 'Зберегти' : 'Додати'}
          </Button>
        </Stack>
      </DialogContent>
    </Dialog>
  );
};

const chipInputSx = {
  bgcolor: SOFT,
  borderRadius: '999px',
  '& fieldset': { border: 'none' },
  '& .MuiOutlinedInput-root': { borderRadius: '999px' },
};

export default RoomModal;
