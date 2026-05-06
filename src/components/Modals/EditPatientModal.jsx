import React, { useState, useEffect, useMemo } from 'react';
import {
  Dialog, DialogTitle, DialogContent, DialogActions,
  Box, Grid, TextField, Typography, Button, InputAdornment,
  Alert, Snackbar,
} from '@mui/material';
import CalendarMonthIcon from '@mui/icons-material/CalendarMonth';
import LocalPhoneOutlinedIcon from '@mui/icons-material/LocalPhoneOutlined';
import { LocalizationProvider } from '@mui/x-date-pickers/LocalizationProvider';
import { AdapterDateFns } from '@mui/x-date-pickers/AdapterDateFns';
import { DatePicker } from '@mui/x-date-pickers/DatePicker';
import { uk } from 'date-fns/locale';

import { useUpdatePatientMutation } from '../../features/api/apiSlice';

// =====================
//   STYLES
// =====================
const labelStyles = {
  color: '#8A94A6',
  fontSize: '0.7rem',
  fontWeight: 700,
  letterSpacing: '1px',
  textTransform: 'uppercase',
  mb: 1,
};

const whiteInputStyles = {
  '& .MuiOutlinedInput-root': {
    bgcolor: '#FFFFFF',
    borderRadius: '12px',
    fontSize: '0.95rem',
    '& fieldset': { borderColor: '#E2E8F0' },
    '&:hover fieldset': { borderColor: '#C3C0FF' },
    '&.Mui-focused fieldset': { borderColor: '#3525CD', borderWidth: '1.5px' },
  },
  '& .MuiOutlinedInput-input': { py: 1.5 },
};

// =====================
//   HELPERS / VALIDATION
// =====================
const toIsoDate = (date) => {
  if (!(date instanceof Date) || isNaN(date.getTime())) return null;
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
};

const parseBirthDate = (raw) => {
  if (!raw) return null;
  if (raw instanceof Date) return isNaN(raw.getTime()) ? null : raw;
  // Accept either 'YYYY-MM-DD' or full ISO; treat as a calendar date in local TZ
  const s = String(raw);
  const ymd = s.length >= 10 ? s.slice(0, 10) : s;
  const [y, m, d] = ymd.split('-').map(Number);
  if (!y || !m || !d) return null;
  const dt = new Date(y, m - 1, d);
  return isNaN(dt.getTime()) ? null : dt;
};

const isValidPastDate = (date) => {
  if (!(date instanceof Date) || isNaN(date.getTime())) return false;
  return date.getTime() < Date.now();
};

// Strict-enough phone check: 10–15 digits, optional leading "+".
const isValidPhone = (phone) => /^\+?\d{10,15}$/.test((phone || '').replace(/\s+/g, ''));

const splitFullName = (fullName = '') => {
  const parts = String(fullName).trim().split(/\s+/);
  if (parts.length <= 1) return { lastName: parts[0] || '', firstName: '' };
  return { lastName: parts[0], firstName: parts.slice(1).join(' ') };
};

// =====================
//   COMPONENT
// =====================
const EditPatientModal = ({ isOpen, onClose, patientData }) => {
  const [updatePatient, { isLoading }] = useUpdatePatientMutation();

  const initial = useMemo(() => {
    if (!patientData) return { firstName: '', lastName: '', phone: '', birthDate: null };
    // Allow either {firstName,lastName} or a single fullName from the summary endpoint.
    let { firstName, lastName } = patientData;
    if (!firstName && !lastName && patientData.fullName) {
      ({ firstName, lastName } = splitFullName(patientData.fullName));
    }
    return {
      firstName: firstName || '',
      lastName: lastName || '',
      phone: patientData.phone || '',
      birthDate: parseBirthDate(patientData.birthDate),
    };
  }, [patientData]);

  const [form, setForm] = useState(initial);
  const [errors, setErrors] = useState({});
  const [serverError, setServerError] = useState('');
  const [toast, setToast] = useState({ open: false, message: '' });

  // Re-sync the form whenever a different patient is loaded into the modal.
  useEffect(() => {
    if (isOpen) {
      setForm(initial);
      setErrors({});
      setServerError('');
    }
  }, [isOpen, initial]);

  const handleChange = (field) => (e) => {
    const value = e?.target ? e.target.value : e;
    setForm((prev) => ({ ...prev, [field]: value }));
    setErrors((prev) => ({ ...prev, [field]: undefined }));
  };

  const validate = () => {
    const next = {};
    if (!form.lastName.trim()) next.lastName = 'Введіть прізвище';
    if (!form.firstName.trim()) next.firstName = 'Введіть імʼя';
    if (!isValidPhone(form.phone)) next.phone = 'Некоректний номер телефону';
    if (!isValidPastDate(form.birthDate)) next.birthDate = 'Дата має бути у минулому';
    setErrors(next);
    return Object.keys(next).length === 0;
  };

  const handleSave = async () => {
    setServerError('');
    if (!validate()) return;
    if (!patientData?.id) {
      setServerError('Не вдалося визначити пацієнта для оновлення');
      return;
    }

    const payload = {
      fullName: `${form.lastName.trim()} ${form.firstName.trim()}`.trim(),
      phone: form.phone.replace(/\s+/g, ''),
      birthDate: toIsoDate(form.birthDate),
    };

    try {
      await updatePatient({ id: patientData.id, data: payload }).unwrap();
      setToast({ open: true, message: 'Дані пацієнта оновлено' });
      onClose?.();
    } catch (err) {
      setServerError(err?.data?.message || 'Не вдалося зберегти зміни');
    }
  };

  return (
    <>
      <Dialog
        open={!!isOpen}
        onClose={isLoading ? undefined : onClose}
        maxWidth="md"
        fullWidth
        PaperProps={{
          sx: {
            borderRadius: '24px',
            overflow: 'hidden',
            boxShadow: '0px 24px 48px rgba(15, 23, 42, 0.18)',
          },
        }}
      >
        {/* HEADER */}
        <DialogTitle
          sx={{
            color: '#151C22',
            fontWeight: 700,
            fontSize: '1.35rem',
            px: 4,
            pt: 3.5,
            pb: 2,
          }}
        >
          Редагувати дані пацієнта
        </DialogTitle>

        {/* BODY */}
        <DialogContent sx={{ px: 4, pb: 3, pt: 0 }}>
          {serverError && (
            <Alert severity="error" sx={{ mb: 2, borderRadius: '12px' }}>
              {serverError}
            </Alert>
          )}

          <Box
            sx={{
              bgcolor: '#F8FAFC',
              borderRadius: '24px',
              p: 3,
            }}
          >
            <LocalizationProvider dateAdapter={AdapterDateFns} adapterLocale={uk}>
              <Grid container spacing={2.5}>
                {/* LAST NAME */}
                <Grid item xs={12} md={6}>
                  <Typography sx={labelStyles}>Прізвище</Typography>
                  <TextField
                    fullWidth
                    placeholder="Шевченко"
                    value={form.lastName}
                    onChange={handleChange('lastName')}
                    error={!!errors.lastName}
                    helperText={errors.lastName || ' '}
                    sx={whiteInputStyles}
                  />
                </Grid>

                {/* FIRST NAME */}
                <Grid item xs={12} md={6}>
                  <Typography sx={labelStyles}>Імʼя</Typography>
                  <TextField
                    fullWidth
                    placeholder="Олена"
                    value={form.firstName}
                    onChange={handleChange('firstName')}
                    error={!!errors.firstName}
                    helperText={errors.firstName || ' '}
                    sx={whiteInputStyles}
                  />
                </Grid>

                {/* PHONE */}
                <Grid item xs={12} md={6}>
                  <Typography sx={labelStyles}>Номер телефону</Typography>
                  <TextField
                    fullWidth
                    placeholder="+380 50 123 45 67"
                    value={form.phone}
                    onChange={handleChange('phone')}
                    error={!!errors.phone}
                    helperText={errors.phone || ' '}
                    InputProps={{
                      startAdornment: (
                        <InputAdornment position="start">
                          <LocalPhoneOutlinedIcon sx={{ color: '#8A94A6', fontSize: 20 }} />
                        </InputAdornment>
                      ),
                    }}
                    sx={whiteInputStyles}
                  />
                </Grid>

                {/* BIRTH DATE */}
                <Grid item xs={12} md={6}>
                  <Typography sx={labelStyles}>Дата народження</Typography>
                  <DatePicker
                    value={form.birthDate}
                    onChange={(val) => handleChange('birthDate')(val)}
                    format="dd.MM.yyyy"
                    disableFuture
                    slotProps={{
                      textField: {
                        fullWidth: true,
                        placeholder: '15.05.1998',
                        error: !!errors.birthDate,
                        helperText: errors.birthDate || ' ',
                        sx: whiteInputStyles,
                        InputProps: {
                          startAdornment: (
                            <InputAdornment position="start">
                              <CalendarMonthIcon sx={{ color: '#8A94A6', fontSize: 20 }} />
                            </InputAdornment>
                          ),
                        },
                      },
                    }}
                  />
                </Grid>
              </Grid>
            </LocalizationProvider>
          </Box>
        </DialogContent>

        {/* FOOTER */}
        <DialogActions
          sx={{
            bgcolor: '#F4F6FB',
            px: 4,
            py: 2.5,
            justifyContent: 'flex-end',
            gap: 1.5,
          }}
        >
          <Button
            onClick={onClose}
            disabled={isLoading}
            sx={{
              color: '#464555',
              fontWeight: 700,
              textTransform: 'none',
              fontSize: '0.95rem',
              px: 2.5,
              '&:hover': { bgcolor: 'transparent', color: '#151C22' },
            }}
          >
            Скасувати
          </Button>
          <Button
            onClick={handleSave}
            disabled={isLoading}
            variant="contained"
            sx={{
              bgcolor: '#3525CD',
              color: '#FFFFFF',
              fontWeight: 700,
              textTransform: 'none',
              fontSize: '0.95rem',
              borderRadius: '12px',
              px: 4,
              py: 1.25,
              boxShadow: '0px 8px 20px rgba(53, 37, 205, 0.28)',
              '&:hover': { bgcolor: '#2A1DB0' },
              '&.Mui-disabled': { bgcolor: '#8A94A6', color: '#FFFFFF' },
            }}
          >
            {isLoading ? 'Збереження...' : 'Зберегти'}
          </Button>
        </DialogActions>
      </Dialog>

      <Snackbar
        open={toast.open}
        autoHideDuration={2500}
        onClose={() => setToast({ open: false, message: '' })}
        anchorOrigin={{ vertical: 'bottom', horizontal: 'right' }}
      >
        <Alert
          severity="success"
          variant="filled"
          onClose={() => setToast({ open: false, message: '' })}
          sx={{ borderRadius: '12px' }}
        >
          {toast.message}
        </Alert>
      </Snackbar>
    </>
  );
};

export default EditPatientModal;
