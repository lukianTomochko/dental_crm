import React, { useEffect, useMemo, useState } from 'react';
import {
  Box,
  Button,
  CircularProgress,
  Dialog,
  DialogContent,
  FormControl,
  IconButton,
  InputAdornment,
  InputLabel,
  MenuItem,
  Select,
  Stack,
  TextField,
  Typography,
} from '@mui/material';
import CloseIcon from '@mui/icons-material/Close';
import PhoneIcon from '@mui/icons-material/Phone';

import {
  useGetClinicLocationsQuery,
  useCreateClinicMutation,
  useUpdateClinicMutation,
} from '../../features/api/apiSlice';

const PRIMARY = '#3525CD';
const TEXT_PRIMARY = '#151C22';
const TEXT_MUTED = '#64748B';
const BORDER = '#E2E8F0';
const SOFT = '#EEF2FF';

// Lightweight inline validator. Mirrors the codebase convention
// (controlled inputs + manual validation) so we don't need to add
// react-hook-form / zod just for one form.
const validate = ({ name, phone, countryId, cityId, address }) => {
  const errs = {};
  if (!name?.trim()) errs.name = 'Введіть назву філії';
  if (!phone?.trim()) errs.phone = 'Введіть телефон';
  else if (phone.replace(/\D/g, '').length < 10) errs.phone = 'Невалідний телефон';
  if (!countryId) errs.countryId = 'Оберіть країну';
  if (!cityId) errs.cityId = 'Оберіть місто';
  if (!address?.trim()) errs.address = 'Введіть адресу';
  return errs;
};

const EMPTY = { name: '', phone: '', countryId: '', cityId: '', address: '' };

/**
 * Reusable Create/Edit modal. Pass `clinic` to switch into edit mode;
 * `onSaved(message)` fires after a successful save so the host page can
 * raise a toast and close.
 */
const ClinicModal = ({ open, mode = 'create', clinic = null, onClose, onSaved }) => {
  const isEdit = mode === 'edit';

  const { data: locations = [], isLoading: locLoading } =
    useGetClinicLocationsQuery(undefined, { skip: !open });
  const [createClinic, { isLoading: isCreating }] = useCreateClinicMutation();
  const [updateClinic, { isLoading: isUpdating }] = useUpdateClinicMutation();

  const [form, setForm] = useState(EMPTY);
  const [errors, setErrors] = useState({});
  const [serverError, setServerError] = useState('');

  // (Re)hydrate form whenever the modal opens or the target clinic changes.
  useEffect(() => {
    if (!open) return;
    setErrors({});
    setServerError('');
    if (isEdit && clinic) {
      setForm({
        name: clinic.name || '',
        phone: clinic.phone || '',
        countryId: clinic.countryId ?? '',
        cityId: clinic.cityId ?? '',
        address: clinic.address || '',
      });
    } else {
      setForm(EMPTY);
    }
  }, [open, isEdit, clinic]);

  // Cities of the currently selected country (drives the City dropdown).
  const citiesOfCountry = useMemo(() => {
    const c = locations.find((co) => co.id === Number(form.countryId));
    return c ? c.cities : [];
  }, [locations, form.countryId]);

  const set = (field) => (e) =>
    setForm((f) => ({ ...f, [field]: e.target.value }));

  // Changing country resets the city, otherwise stale-city errors leak
  // through. The user request also says "Country chosen automatically",
  // which we honor by syncing country whenever a city is picked from a
  // different country.
  const onCountryChange = (e) => {
    const newCountryId = e.target.value;
    setForm((f) => ({ ...f, countryId: newCountryId, cityId: '' }));
  };
  const onCityChange = (e) => {
    const newCityId = Number(e.target.value);
    const owningCountry = locations.find((co) =>
      co.cities.some((c) => c.id === newCityId),
    );
    setForm((f) => ({
      ...f,
      cityId: newCityId,
      countryId: owningCountry ? owningCountry.id : f.countryId,
    }));
  };

  const submit = async () => {
    const errs = validate(form);
    setErrors(errs);
    if (Object.keys(errs).length > 0) return;

    const payload = {
      name: form.name.trim(),
      address: form.address.trim(),
      phone: form.phone.trim(),
      cityId: Number(form.cityId),
    };

    try {
      if (isEdit) {
        await updateClinic({ id: clinic.id, ...payload }).unwrap();
        onSaved?.('Клініку оновлено');
      } else {
        await createClinic(payload).unwrap();
        onSaved?.('Клініку додано');
      }
      onClose?.();
    } catch (err) {
      const msg = err?.data?.message || 'Не вдалося зберегти клініку';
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
            {isEdit ? 'Редагувати філію' : 'Додати нову філію'}
          </Typography>
          <IconButton onClick={onClose} disabled={saving}>
            <CloseIcon />
          </IconButton>
        </Stack>

        <Stack spacing={2}>
          <Field label="Назва філії" error={errors.name}>
            <TextField
              size="small"
              fullWidth
              placeholder="Назва філії..."
              value={form.name}
              onChange={set('name')}
              error={Boolean(errors.name)}
              sx={chipInputSx}
            />
          </Field>

          <Field label="Контактний телефон" error={errors.phone}>
            <TextField
              size="small"
              fullWidth
              placeholder="+380..."
              value={form.phone}
              onChange={set('phone')}
              error={Boolean(errors.phone)}
              sx={chipInputSx}
              InputProps={{
                startAdornment: (
                  <InputAdornment position="start">
                    <PhoneIcon sx={{ color: PRIMARY, fontSize: 18 }} />
                  </InputAdornment>
                ),
              }}
            />
          </Field>

          <Stack direction="row" spacing={2}>
            <Field label="Країна" error={errors.countryId} sx={{ flex: 1 }}>
              <FormControl size="small" fullWidth error={Boolean(errors.countryId)}>
                <Select
                  displayEmpty
                  value={form.countryId}
                  onChange={onCountryChange}
                  sx={selectSx}
                  disabled={locLoading}
                >
                  <MenuItem value="">
                    <em style={{ color: TEXT_MUTED }}>Оберіть країну</em>
                  </MenuItem>
                  {locations.map((co) => (
                    <MenuItem key={co.id} value={co.id}>
                      {co.name}
                    </MenuItem>
                  ))}
                </Select>
              </FormControl>
            </Field>

            <Field label="Місто" error={errors.cityId} sx={{ flex: 1 }}>
              <FormControl
                size="small"
                fullWidth
                error={Boolean(errors.cityId)}
                disabled={locLoading || !form.countryId}
              >
                <Select
                  displayEmpty
                  value={form.cityId}
                  onChange={onCityChange}
                  sx={selectSx}
                >
                  <MenuItem value="">
                    <em style={{ color: TEXT_MUTED }}>Оберіть місто</em>
                  </MenuItem>
                  {citiesOfCountry.map((c) => (
                    <MenuItem key={c.id} value={c.id}>
                      {c.name}
                    </MenuItem>
                  ))}
                </Select>
              </FormControl>
            </Field>
          </Stack>

          <Field label="Адреса" error={errors.address}>
            <TextField
              size="small"
              fullWidth
              placeholder="Вулиця, номер будинку..."
              value={form.address}
              onChange={set('address')}
              error={Boolean(errors.address)}
              sx={chipInputSx}
            />
          </Field>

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
            {isEdit ? 'Зберегти зміни' : 'Зберегти клініку'}
          </Button>
        </Stack>
      </DialogContent>
    </Dialog>
  );
};

// Small label + input wrapper to keep the form visually consistent with
// the rounded "chip" input style from the mockup.
const Field = ({ label, error, children, sx }) => (
  <Box sx={sx}>
    <Typography sx={{ fontSize: 13, fontWeight: 600, color: TEXT_PRIMARY, mb: 0.5 }}>
      {label}
    </Typography>
    {children}
    {error && (
      <Typography sx={{ color: '#DC2626', fontSize: 12, mt: 0.5 }}>{error}</Typography>
    )}
  </Box>
);

const chipInputSx = {
  bgcolor: SOFT,
  borderRadius: '999px',
  '& fieldset': { border: 'none' },
  '& .MuiOutlinedInput-root': { borderRadius: '999px' },
};

const selectSx = {
  bgcolor: SOFT,
  borderRadius: '999px',
  '& fieldset': { border: 'none' },
};

export default ClinicModal;
