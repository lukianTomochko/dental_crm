import React, { useEffect, useMemo, useState } from 'react';
import {
  Alert,
  Box,
  Button,
  CircularProgress,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  IconButton,
  InputAdornment,
  MenuItem,
  Stack,
  TextField,
  Typography,
} from '@mui/material';
import CloseIcon from '@mui/icons-material/Close';
import AccessTimeOutlinedIcon from '@mui/icons-material/AccessTimeOutlined';
import LocalAtmOutlinedIcon from '@mui/icons-material/LocalAtmOutlined';

import {
  useGetDictionaryQuery,
  useCreateProcedureMutation,
  useUpdateProcedureMutation,
} from '../../features/api/apiSlice';

const PRIMARY = '#3525CD';
const TEXT_PRIMARY = '#151C22';
const TEXT_MUTED = '#64748B';

/**
 * Create / edit modal for the Procedures dictionary.
 *
 * Fields (per spec):
 *   - name           (required, max 40 chars — backend enforces)
 *   - categoryId     (required, dropdown sourced from `procedureCategories`)
 *   - description    (optional, multi-line)
 *   - durationMinutes(required, integer minutes; backend stores @db.Time)
 *   - price          (required, Decimal(6,1))
 *
 * Modes
 *   - mode='create' → POST /dictionaries/procedures
 *   - mode='edit'   → PUT  /dictionaries/procedures/:id  (initial.id)
 *
 * Errors from the backend (validation, FK violation, etc.) bubble up
 * as `data.message` and are surfaced verbatim in the inline banner.
 */
const ProcedureModal = ({ open, mode = 'create', initial = null, onClose }) => {
  const isEdit = mode === 'edit';

  const [form, setForm] = useState({
    name: '',
    categoryId: '',
    description: '',
    durationMinutes: '',
    price: '',
  });
  const [errorMsg, setErrorMsg] = useState('');

  // Re-initialise the form whenever the modal opens or the target
  // procedure changes. Closing the modal does NOT clear it eagerly;
  // we wait for the next open so closing animations don't flash.
  useEffect(() => {
    if (!open) return;
    setErrorMsg('');
    if (isEdit && initial) {
      setForm({
        name: initial.name || '',
        categoryId: initial.categoryId ?? '',
        description: initial.description || '',
        durationMinutes:
          initial.durationMinutes != null ? String(initial.durationMinutes) : '',
        price: initial.price != null ? String(initial.price) : '',
      });
    } else {
      setForm({
        name: '',
        categoryId: '',
        description: '',
        durationMinutes: '',
        price: '',
      });
    }
  }, [open, isEdit, initial]);

  // Categories dropdown — uses the SAME generic dictionary endpoint
  // as the inline tables. Cached separately so opening this modal
  // multiple times doesn't refetch.
  const { data: catsData, isFetching: isCatsLoading } =
    useGetDictionaryQuery('procedureCategories', { skip: !open });
  const categories = catsData?.items || [];

  const [createProc, { isLoading: isCreating }] = useCreateProcedureMutation();
  const [updateProc, { isLoading: isUpdating }] = useUpdateProcedureMutation();
  const isBusy = isCreating || isUpdating;

  const canSubmit = useMemo(() => {
    if (!form.name.trim()) return false;
    if (!form.categoryId) return false;
    if (form.durationMinutes === '' || Number(form.durationMinutes) <= 0) return false;
    if (form.price === '' || Number(form.price) < 0) return false;
    return true;
  }, [form]);

  const handleSubmit = async () => {
    if (!canSubmit) return;
    setErrorMsg('');
    const payload = {
      name: form.name.trim(),
      categoryId: Number(form.categoryId),
      description: form.description.trim(),
      durationMinutes: Number(form.durationMinutes),
      price: Number(form.price),
    };
    try {
      if (isEdit) {
        await updateProc({ id: initial.id, ...payload }).unwrap();
      } else {
        await createProc(payload).unwrap();
      }
      onClose?.();
    } catch (err) {
      const msg =
        err?.data?.message ||
        err?.error ||
        'Не вдалося зберегти процедуру.';
      setErrorMsg(Array.isArray(msg) ? msg.join('; ') : String(msg));
    }
  };

  return (
    <Dialog
      open={open}
      onClose={isBusy ? undefined : onClose}
      maxWidth="sm"
      fullWidth
      PaperProps={{ sx: { borderRadius: 3 } }}
    >
      <DialogTitle
        sx={{
          fontWeight: 800,
          color: TEXT_PRIMARY,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
        }}
      >
        <span>
          {isEdit ? 'Редагування процедури' : 'Додавання нової процедури'}
        </span>
        <IconButton onClick={onClose} disabled={isBusy} size="small">
          <CloseIcon />
        </IconButton>
      </DialogTitle>

      <DialogContent dividers sx={{ pt: 3 }}>
        <Stack spacing={2.5}>
          <TextField
            label="Назва процедури *"
            size="small"
            fullWidth
            value={form.name}
            onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
            placeholder="Напр. Складне атипове видалення зуба мудрості"
          />

          <TextField
            select
            label="Категорія послуги *"
            size="small"
            fullWidth
            value={form.categoryId}
            onChange={(e) =>
              setForm((f) => ({ ...f, categoryId: e.target.value }))
            }
            disabled={isCatsLoading}
            helperText={
              isCatsLoading
                ? 'Завантаження категорій…'
                : categories.length === 0
                  ? 'Немає категорій. Створіть категорію у відповідному довіднику.'
                  : ''
            }
          >
            {categories.map((c) => (
              <MenuItem key={c.id} value={c.id}>
                {c.name}
              </MenuItem>
            ))}
          </TextField>

          <TextField
            label="Опис для адміністратора (опціонально)"
            size="small"
            fullWidth
            multiline
            minRows={3}
            value={form.description}
            onChange={(e) =>
              setForm((f) => ({ ...f, description: e.target.value }))
            }
            placeholder="Напр.: вимагає підготовки спеціального набору інструментів для складних хірургічних втручань."
          />

          <Stack direction={{ xs: 'column', sm: 'row' }} spacing={2}>
            <TextField
              label="Тривалість *"
              type="number"
              size="small"
              fullWidth
              value={form.durationMinutes}
              onChange={(e) =>
                setForm((f) => ({ ...f, durationMinutes: e.target.value }))
              }
              InputProps={{
                endAdornment: (
                  <InputAdornment position="end">
                    <AccessTimeOutlinedIcon fontSize="small" sx={{ color: TEXT_MUTED }} />
                    <Typography sx={{ ml: 0.5, color: TEXT_MUTED, fontSize: 13 }}>
                      хв
                    </Typography>
                  </InputAdornment>
                ),
              }}
              inputProps={{ min: 1, step: 1 }}
            />
            <TextField
              label="Базова ціна *"
              type="number"
              size="small"
              fullWidth
              value={form.price}
              onChange={(e) =>
                setForm((f) => ({ ...f, price: e.target.value }))
              }
              InputProps={{
                endAdornment: (
                  <InputAdornment position="end">
                    <LocalAtmOutlinedIcon fontSize="small" sx={{ color: TEXT_MUTED }} />
                    <Typography sx={{ ml: 0.5, color: TEXT_MUTED, fontSize: 13 }}>
                      грн
                    </Typography>
                  </InputAdornment>
                ),
              }}
              inputProps={{ min: 0, step: 0.1 }}
            />
          </Stack>

          {errorMsg && (
            <Alert
              severity="error"
              onClose={() => setErrorMsg('')}
              sx={{ borderRadius: 2 }}
            >
              {errorMsg}
            </Alert>
          )}
        </Stack>
      </DialogContent>

      <DialogActions sx={{ p: 2 }}>
        <Button
          onClick={onClose}
          disabled={isBusy}
          sx={{ color: TEXT_MUTED, textTransform: 'none', fontWeight: 700 }}
        >
          Скасувати
        </Button>
        <Button
          onClick={handleSubmit}
          disabled={!canSubmit || isBusy}
          startIcon={isBusy ? <CircularProgress size={16} sx={{ color: '#fff' }} /> : null}
          sx={{
            bgcolor: PRIMARY,
            color: '#fff',
            borderRadius: '999px',
            textTransform: 'none',
            fontWeight: 700,
            px: 3,
            '&:hover': { bgcolor: '#2C1FB0' },
            '&.Mui-disabled': { bgcolor: PRIMARY, color: '#fff', opacity: 0.5 },
          }}
        >
          {isEdit ? 'Зберегти зміни' : 'Зберегти процедуру'}
        </Button>
      </DialogActions>
    </Dialog>
  );
};

export default ProcedureModal;
