import React, { useState, useEffect } from 'react';
import {
  Dialog, DialogTitle, DialogContent, DialogActions,
  Box, Grid, TextField, Typography, Button, InputAdornment,
  Alert, Collapse,
} from '@mui/material';
import CalendarMonthIcon from '@mui/icons-material/CalendarMonth';
import { LocalizationProvider } from '@mui/x-date-pickers/LocalizationProvider';
import { AdapterDateFns } from '@mui/x-date-pickers/AdapterDateFns';
import { DatePicker } from '@mui/x-date-pickers/DatePicker';
import { uk } from 'date-fns/locale';
import { MuiTelInput, matchIsValidTel } from 'mui-tel-input';

import { useCreatePatientMutation } from '../../features/api/apiSlice';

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
//   VALIDATION
// =====================
const isValidPastDate = (date) => {
  if (!(date instanceof Date) || isNaN(date.getTime())) return false;
  const now = new Date();
  // у БД PatientBirthDate — DATE, тому час нам не важливий, перевіряємо, що дата у минулому
  return date.getTime() < now.getTime();
};

const toIsoDate = (date) => {
  const pad = (n) => (n < 10 ? '0' + n : '' + n);
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
};

// =====================
//   COMPONENT
// =====================
const AddPatientModal = ({ open, onClose, onCreated }) => {
  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [phone, setPhone] = useState('');
  const [birthDate, setBirthDate] = useState(null);

  const [fieldErrors, setFieldErrors] = useState({
    firstName: false, lastName: false, phone: false, birthDate: false,
  });
  const [alertMsg, setAlertMsg] = useState('');

  const [createPatient, { isLoading }] = useCreatePatientMutation();

  // Reset form when modal opens
  useEffect(() => {
    if (open) {
      setFirstName('');
      setLastName('');
      setPhone('');
      setBirthDate(null);
      setFieldErrors({ firstName: false, lastName: false, phone: false, birthDate: false });
      setAlertMsg('');
    }
  }, [open]);

  const handleClose = () => {
    if (isLoading) return;
    onClose?.();
  };

  const handleSubmit = async () => {
    // Валідація всіх полів
    const errors = {
      lastName: lastName.trim() === '',
      firstName: firstName.trim() === '',
      phone: !matchIsValidTel(phone),
      birthDate: !isValidPastDate(birthDate),
    };
    setFieldErrors(errors);

    if (Object.values(errors).some(Boolean)) {
      setAlertMsg('Будь ласка, заповніть усі поля коректно.');
      return;
    }

    setAlertMsg('');

    const payload = {
      fullName: `${lastName.trim()} ${firstName.trim()}`,
      phone: phone.trim(),
      birthDate: toIsoDate(birthDate),
    };

    try {
      const created = await createPatient(payload).unwrap();
      onCreated?.(created);
      onClose?.();
    } catch (err) {
      const msg = err?.data?.message || err?.error || 'Не вдалося створити пацієнта. Спробуйте ще раз.';
      setAlertMsg(typeof msg === 'string' ? msg : 'Помилка сервера. Спробуйте ще раз.');
    }
  };

  return (
    <LocalizationProvider dateAdapter={AdapterDateFns} adapterLocale={uk}>
      <Dialog
        open={open}
        onClose={handleClose}
        maxWidth="sm"
        fullWidth
        PaperProps={{
          sx: {
            borderRadius: '24px',
            overflow: 'hidden',
            boxShadow: '0px 20px 48px rgba(15, 23, 42, 0.12)',
          },
        }}
      >
        {/* HEADER */}
        <DialogTitle
          sx={{
            color: '#151C22',
            fontWeight: 800,
            fontSize: '1.4rem',
            px: 4, pt: 3.5, pb: 2,
            borderBottom: '1px solid #EEF1F6',
          }}
        >
          Створити пацієнта
        </DialogTitle>

        {/* FORM AREA */}
        <DialogContent sx={{ p: 3, bgcolor: '#FFFFFF' }}>
          <Collapse in={!!alertMsg}>
            <Alert
              severity="error"
              onClose={() => setAlertMsg('')}
              sx={{ borderRadius: '12px', mb: 2 }}
            >
              {alertMsg}
            </Alert>
          </Collapse>

          <Box
            sx={{
              bgcolor: '#F8FAFC',
              borderRadius: '24px',
              p: 3,
              border: '1px solid #EEF1F6',
            }}
          >
            <Grid container spacing={2.5}>
              <Grid item xs={12} sm={6}>
                <Typography sx={labelStyles}>Ім'я</Typography>
                <TextField
                  fullWidth
                  placeholder="Олена"
                  sx={whiteInputStyles}
                  value={firstName}
                  onChange={(e) => {
                    setFirstName(e.target.value);
                    setFieldErrors((p) => ({ ...p, firstName: e.target.value.trim() === '' }));
                  }}
                  error={fieldErrors.firstName}
                  helperText={fieldErrors.firstName ? "Ім'я обов'язкове" : ''}
                />
              </Grid>

              <Grid item xs={12} sm={6}>
                <Typography sx={labelStyles}>Прізвище</Typography>
                <TextField
                  fullWidth
                  placeholder="Шевченко"
                  sx={whiteInputStyles}
                  value={lastName}
                  onChange={(e) => {
                    setLastName(e.target.value);
                    setFieldErrors((p) => ({ ...p, lastName: e.target.value.trim() === '' }));
                  }}
                  error={fieldErrors.lastName}
                  helperText={fieldErrors.lastName ? "Прізвище обов'язкове" : ''}
                />
              </Grid>

              <Grid item xs={12} sm={6}>
                <Typography sx={labelStyles}>Номер телефону</Typography>
                <MuiTelInput
                  fullWidth
                  defaultCountry="UA"
                  preferredCountries={['UA', 'PL', 'DE', 'US', 'GB']}
                  langOfCountryName="uk"
                  value={phone}
                  onChange={(val) => {
                    setPhone(val);
                    setFieldErrors((p) => ({
                      ...p,
                      phone: val.trim() !== '' && !matchIsValidTel(val),
                    }));
                  }}
                  error={fieldErrors.phone}
                  helperText={fieldErrors.phone ? 'Введіть коректний номер телефону' : ''}
                  sx={whiteInputStyles}
                />
              </Grid>

              <Grid item xs={12} sm={6}>
                <Typography sx={labelStyles}>Дата народження</Typography>
                <DatePicker
                  value={birthDate}
                  onChange={(val) => {
                    setBirthDate(val);
                    setFieldErrors((p) => ({ ...p, birthDate: !isValidPastDate(val) }));
                  }}
                  format="dd.MM.yyyy"
                  disableFuture
                  slotProps={{
                    textField: {
                      fullWidth: true,
                      placeholder: 'ДД.ММ.РРРР',
                      sx: whiteInputStyles,
                      error: fieldErrors.birthDate,
                      helperText: fieldErrors.birthDate ? 'Виберіть коректну дату у минулому' : '',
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
          </Box>
        </DialogContent>

        {/* FOOTER */}
        <DialogActions
          sx={{
            bgcolor: '#F6FAFF',
            px: 4, py: 2.5,
            borderTop: '1px solid #EEF1F6',
            gap: 1,
          }}
        >
          <Button
            onClick={handleClose}
            disabled={isLoading}
            sx={{
              color: '#464555',
              fontWeight: 700,
              textTransform: 'none',
              px: 3,
              '&:hover': { bgcolor: 'rgba(70, 69, 85, 0.06)' },
            }}
          >
            Скасувати
          </Button>
          <Button
            variant="contained"
            disabled={isLoading}
            onClick={handleSubmit}
            sx={{
              bgcolor: '#3525CD',
              color: '#FFFFFF',
              fontWeight: 700,
              textTransform: 'none',
              borderRadius: '12px',
              px: 4, py: 1.25,
              boxShadow: '0px 8px 20px rgba(53, 37, 205, 0.25)',
              '&:hover': { bgcolor: '#2B1EB3' },
              '&.Mui-disabled': { bgcolor: '#A8A2E8', color: '#FFFFFF' },
            }}
          >
            {isLoading ? 'Збереження...' : 'Зберегти'}
          </Button>
        </DialogActions>
      </Dialog>
    </LocalizationProvider>
  );
};

export default AddPatientModal;
