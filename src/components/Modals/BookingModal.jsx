import React, { useState, useEffect } from 'react';
import {
  Dialog, Box, Typography, Button, TextField, Select, MenuItem,
  Autocomplete, Grid, InputAdornment, Alert, Collapse, ListSubheader
} from '@mui/material';
import SearchIcon from '@mui/icons-material/Search';
import AddCircleOutlinedIcon from '@mui/icons-material/AddCircleOutlined';
import ArrowBackIcon from '@mui/icons-material/ArrowBack';
import LocalPhoneOutlinedIcon from '@mui/icons-material/LocalPhoneOutlined';
import { MuiTelInput, matchIsValidTel } from 'mui-tel-input';

import { DatePicker } from '@mui/x-date-pickers/DatePicker';
import { TimePicker } from '@mui/x-date-pickers/TimePicker';
import CalendarMonthIcon from '@mui/icons-material/CalendarMonth';

import {
  useSearchPatientsQuery,
  useGetDoctorProceduresQuery,
  useCreateAppointmentMutation,
  useUpdateAppointmentMutation
} from '../../features/api/apiSlice';

// === СТИЛІ ===
const figmaInputStyles = {
  backgroundColor: '#F0F4F8',
  borderRadius: '16px',
  '& .MuiOutlinedInput-notchedOutline': { border: 'none' },
  '&:hover .MuiOutlinedInput-notchedOutline': { border: 'none' },
  '&.Mui-focused .MuiOutlinedInput-notchedOutline': { border: '2px solid #4F46E5' },
};

const figmaWhiteInputStyles = {
  backgroundColor: '#FFFFFF',
  borderRadius: '12px',
  '& .MuiOutlinedInput-notchedOutline': { border: '1px solid #E2E8F0' },
  '&:hover .MuiOutlinedInput-notchedOutline': { border: '1px solid #CBD5E1' },
  '&.Mui-focused .MuiOutlinedInput-notchedOutline': { border: '2px solid #4F46E5' },
};

const figmaLabelStyles = {
  fontSize: '0.75rem', fontWeight: 700, color: '#464555', textTransform: 'uppercase', mb: 1, display: 'block'
};

const isValidDate = (d) => {
  return d instanceof Date && !isNaN(d);
};

const BookingModal = ({ open, onClose, initialData, doctors }) => {
  const [isNewPatient, setIsNewPatient] = useState(false);

  const [searchQuery, setSearchQuery] = useState('');
  const [selectedPatient, setSelectedPatient] = useState(null);
  const [newPatientForm, setNewPatientForm] = useState({ firstName: '', lastName: '', phone: '', birthDate: null });

  const [selectedDoctor, setSelectedDoctor] = useState('');
  const [selectedProcedure, setSelectedProcedure] = useState('');

  const [bookingDate, setBookingDate] = useState(null);
  const [startTime, setStartTime] = useState(null);
  const [endTime, setEndTime] = useState(null);

  // НОВИЙ СТЕЙТ ДЛЯ ПОМИЛОК
  const [formError, setFormError] = useState(null);
  const [fieldErrors, setFieldErrors] = useState({
    selectedPatient: false,
    firstName: false,
    lastName: false,
    phone: false,
    birthDate: false,
    selectedDoctor: false,
    selectedProcedure: false,
    bookingDate: false,
    startTime: false,
    endTime: false,
  });

  const [createAppointment, { isLoading: isCreating }] = useCreateAppointmentMutation();
  const [updateAppointment, { isLoading: isUpdating }] = useUpdateAppointmentMutation();
  const isSaving = isCreating || isUpdating;

  const { data: searchResults = [], isFetching } = useSearchPatientsQuery(searchQuery, {
    skip: searchQuery.length < 2,
  });

  const { data: doctorProcedures = [], isFetching: isLoadingProcedures } = useGetDoctorProceduresQuery(selectedDoctor, {
    skip: !selectedDoctor,
  });

  // Ініціалізація даних при відкритті модалки + ДЕБАГ
  useEffect(() => {
    if (open) {
      if (initialData) {
        if (initialData.id) {
          // 1. Примусово конвертуємо в Number, щоб Select точно знайшов збіг
          setSelectedDoctor(initialData.doctorId ? Number(initialData.doctorId) : '');
          setSelectedProcedure(initialData.procedureId ? Number(initialData.procedureId) : '');

          const initPatient = {
            PatientID: initialData.patientId,
            PatientFullName: initialData.patientName,
            PatientPhone: initialData.patientPhone || ''
          };
          setSelectedPatient(initPatient);

          if (initialData.startTime) {
            const startD = new Date(initialData.startTime);
            setBookingDate(startD);
            setStartTime(startD);
          }
          if (initialData.endTime) {
            setEndTime(new Date(initialData.endTime));
          }
        } else {
          // РЕЖИМ СТВОРЕННЯ (через клік по сітці)
          setSelectedDoctor(initialData.doctorId ? Number(initialData.doctorId) : '');
          setSelectedProcedure('');

          if (initialData.date) {
            const [day, month, year] = initialData.date.split('.');
            setBookingDate(new Date(`${year}-${month}-${day}`));
          }

          if (initialData.startTime) {
            const [hours, minutes] = initialData.startTime.split(':');
            const timeObj = new Date();
            timeObj.setHours(hours, minutes, 0);
            setStartTime(timeObj);
            setEndTime(new Date(timeObj.getTime() + 30 * 60000));
          }
        }
      }
    } else {
      // ОЧИЩЕННЯ ПРИ ЗАКРИТТІ
      setIsNewPatient(false);
      setSearchQuery('');
      setSelectedPatient(null);
      setNewPatientForm({ firstName: '', lastName: '', phone: '', birthDate: null });
      setSelectedDoctor('');
      setSelectedProcedure('');
      setBookingDate(null);
      setStartTime(null);
      setEndTime(null);
      setFormError(null);
      setFieldErrors({
        selectedPatient: false, firstName: false, lastName: false, phone: false,
        birthDate: false, selectedDoctor: false, selectedProcedure: false,
        bookingDate: false, startTime: false, endTime: false,
      });
    }
  }, [open, initialData]); // Прибрані doctorProcedures та searchResults, щоб уникнути нескінченного циклу

  useEffect(() => {
    if (selectedProcedure && isValidDate(startTime) && doctorProcedures.length > 0) {
      let procedure = null;
      const procIdToFind = typeof selectedProcedure === 'string' ? parseInt(selectedProcedure) : selectedProcedure;
      
      for (const cat of doctorProcedures) {
        const found = cat.procedures?.find(p => (typeof p.id === 'string' ? parseInt(p.id) : p.id) === procIdToFind);
        if (found) {
          procedure = found;
          break;
        }
      }

      if (procedure && typeof procedure.duration === 'number') {
        const newEndTime = new Date(startTime);
        newEndTime.setMinutes(newEndTime.getMinutes() + procedure.duration);
        setEndTime(newEndTime);
      }
    }
  }, [selectedProcedure, startTime, doctorProcedures, initialData]);

  // matchIsValidTel — повертає true, якщо номер коректний для обраної країни
  const validatePhoneNumber = (phone) => matchIsValidTel(phone || '');

  const handleSave = async () => {
    // Очищаємо попередню помилку перед новою спробою
    setFormError(null);
    const newErrors = { ...fieldErrors };

    // ВАЛІДАЦІЯ ПАЦІЄНТА
    if (isNewPatient) {
      // Валідація нового пацієнта
      if (!newPatientForm.firstName || newPatientForm.firstName.trim() === '') {
        setFormError("Будь ласка, введіть ім'я пацієнта.");
        newErrors.firstName = true;
        setFieldErrors(newErrors);
        return;
      }
      if (!newPatientForm.lastName || newPatientForm.lastName.trim() === '') {
        setFormError("Будь ласка, введіть прізвище пацієнта.");
        newErrors.lastName = true;
        setFieldErrors(newErrors);
        return;
      }
      if (!newPatientForm.phone || newPatientForm.phone.trim() === '') {
        setFormError("Будь ласка, введіть номер телефону.");
        newErrors.phone = true;
        setFieldErrors(newErrors);
        return;
      }
      if (!validatePhoneNumber(newPatientForm.phone)) {
        setFormError("Будь ласка, введіть коректний номер телефону.");
        newErrors.phone = true;
        setFieldErrors(newErrors);
        return;
      }
      if (!isValidDate(newPatientForm.birthDate)) {
        setFormError("Будь ласка, оберіть дату народження.");
        newErrors.birthDate = true;
        setFieldErrors(newErrors);
        return;
      }
      // Перевірка, що дата народження не в майбутньому
      if (newPatientForm.birthDate > new Date()) {
        setFormError("Дата народження не може бути в майбутньому.");
        newErrors.birthDate = true;
        setFieldErrors(newErrors);
        return;
      }
      // Перевірка мінімального віку (наприклад, 10 років)
      const birthDate = new Date(newPatientForm.birthDate);
      const age = new Date().getFullYear() - birthDate.getFullYear();
      const monthDiff = new Date().getMonth() - birthDate.getMonth();
      if (monthDiff < 0 || (monthDiff === 0 && new Date().getDate() < birthDate.getDate())) {
        const actualAge = age - 1;
        if (actualAge < 1) {
          setFormError("Пацієнт повинен бути старше 1 року.");
          newErrors.birthDate = true;
          setFieldErrors(newErrors);
          return;
        }
      }
    } else {
      // Валідація вибору існуючого пацієнта
      if (!selectedPatient) {
        setFormError("Будь ласка, оберіть пацієнта або створіть нового.");
        newErrors.selectedPatient = true;
        setFieldErrors(newErrors);
        return;
      }
    }

    // ВАЛІДАЦІЯ ЛІКАРЯ
    if (!selectedDoctor) {
      setFormError("Будь ласка, оберіть лікаря.");
      newErrors.selectedDoctor = true;
      setFieldErrors(newErrors);
      return;
    }

    // ВАЛІДАЦІЯ ПРОЦЕДУРИ
    if (!selectedProcedure) {
      setFormError("Будь ласка, оберіть процедуру.");
      newErrors.selectedProcedure = true;
      setFieldErrors(newErrors);
      return;
    }

    // ВАЛІДАЦІЯ ДАТИ
    if (!isValidDate(bookingDate)) {
      setFormError("Будь ласка, введіть коректну дату прийому.");
      newErrors.bookingDate = true;
      setFieldErrors(newErrors);
      return;
    }
    // Перевірка, що дата не в минулому
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const selectedDate = new Date(bookingDate);
    selectedDate.setHours(0, 0, 0, 0);
    if (selectedDate < today) {
      setFormError("Дата прийому не може бути в минулому.");
      newErrors.bookingDate = true;
      setFieldErrors(newErrors);
      return;
    }

    // ВАЛІДАЦІЯ ЧАСУ ПОЧАТКУ
    if (!isValidDate(startTime)) {
      setFormError("Будь ласка, введіть коректний час початку.");
      newErrors.startTime = true;
      setFieldErrors(newErrors);
      return;
    }

    // ВАЛІДАЦІЯ ЧАСУ ЗАВЕРШЕННЯ
    if (!isValidDate(endTime)) {
      setFormError("Будь ласка, введіть коректний час завершення.");
      newErrors.endTime = true;
      setFieldErrors(newErrors);
      return;
    }

    // ВАЛІДАЦІЯ ЧАСУ
    if (startTime >= endTime) {
      setFormError("Час завершення повинен бути пізнішим за час початку.");
      newErrors.startTime = true;
      newErrors.endTime = true;
      setFieldErrors(newErrors);
      return;
    }

    // ВАЛІДАЦІЯ ТРИВАЛОСТІ ПРИЙОМУ (не більше 3 годин)
    const durationMinutes = (endTime - startTime) / (1000 * 60);
    if (durationMinutes > 180) {
      setFormError("Тривалість прийому не повинна перевищувати 3 години.");
      newErrors.startTime = true;
      newErrors.endTime = true;
      setFieldErrors(newErrors);
      return;
    }

    try {
      const toLocalISO = (date) => {
        const pad = (n) => (n < 10 ? '0' + n : n);
        return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}:${pad(date.getSeconds())}.000Z`;
      };

      const year = bookingDate.getFullYear();
      const month = bookingDate.getMonth();
      const date = bookingDate.getDate();

      const finalStartTime = new Date(year, month, date, startTime.getHours(), startTime.getMinutes());
      const finalEndTime = new Date(year, month, date, endTime.getHours(), endTime.getMinutes());

      const payload = {
        isNewPatient,
        patientId: !isNewPatient ? selectedPatient?.PatientID : null,
        patientData: isNewPatient ? newPatientForm : null,
        doctorId: selectedDoctor,
        procedureId: selectedProcedure,
        date: toLocalISO(finalStartTime).split('T')[0],
        startTime: toLocalISO(finalStartTime),
        endTime: toLocalISO(finalEndTime),
      };

      if (initialData?.id) {
        await updateAppointment({ id: initialData.id, data: payload }).unwrap();
      } else {
        await createAppointment(payload).unwrap();
      }

      // Успішне збереження: просто закриваємо вікно (можна додати глобальний Snackbar пізніше)
      onClose();
    } catch (error) {
      console.error('Помилка збереження:', error);
      // ВСТАНОВЛЮЄМО ПОМИЛКУ З БЕКЕНДУ (наприклад, колізію часу)
      setFormError(error.data?.message || 'Помилка при створенні запису. Перевірте введені дані.');
    }
  };

  return (
    <Dialog open={open} onClose={onClose} maxWidth="md" fullWidth PaperProps={{ sx: { borderRadius: '24px', boxShadow: '0px 12px 40px rgba(21, 28, 34, 0.1)', overflow: 'hidden' } }}>
      <Box sx={{ p: { xs: 3, md: 5 }, bgcolor: '#FFFFFF' }}>
        <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: formError ? 2 : 4 }}>
          <Typography variant="h5" sx={{ fontWeight: 700, fontFamily: 'Manrope', color: '#151C22' }}>
            {initialData?.id ? 'Редагувати запис' : 'Новий запис'}
          </Typography>
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, bgcolor: '#F0F4F8', px: 2, py: 0.75, borderRadius: '20px' }}>
            <Box sx={{ width: 8, height: 8, bgcolor: '#4F46E5', borderRadius: '50%' }} />
            <Typography variant="caption" sx={{ fontWeight: 700, color: '#464555' }}>
              Статус: Заплановано
            </Typography>
          </Box>
        </Box>

        {/* БЛОК ВИВЕДЕННЯ ПОМИЛОК */}
        <Collapse in={!!formError}>
          <Alert severity="error" sx={{ mb: 4, borderRadius: '12px', fontWeight: 600 }}>
            {formError}
          </Alert>
        </Collapse>

        {/* БЛОК ПАЦІЄНТА */}
        {!isNewPatient ? (
          <Box sx={{ mb: 4 }}>
            <Autocomplete
              options={searchResults}
              getOptionLabel={(o) => {
                if (typeof o === 'string') return o;
                return `${o.PatientFullName} (${o.PatientPhone || '---'})`;
              }}
              isOptionEqualToValue={(option, value) => option.PatientID === value?.PatientID}
              onInputChange={(e, val) => setSearchQuery(val)}
              value={selectedPatient}
              onChange={(e, val) => {
                setSelectedPatient(val);
                setFieldErrors({ ...fieldErrors, selectedPatient: !val });
              }}
              noOptionsText="Введіть ім'я або телефон для пошуку..."
              loading={isFetching}
              renderInput={(params) => (
                <TextField
                  {...params}
                  placeholder="Пошук пацієнта (ПІБ або телефон)"
                  sx={figmaInputStyles}
                  error={fieldErrors.selectedPatient}
                  helperText={fieldErrors.selectedPatient ? "Виберіть пацієнта" : ""}
                  InputProps={{
                    ...params.InputProps,
                    startAdornment: (
                      <InputAdornment position="start">
                        <SearchIcon sx={{ color: '#8A94A6', ml: 1, mr: 0.5 }} />
                      </InputAdornment>
                    )
                  }}
                />
              )}
            />
            <Button startIcon={<AddCircleOutlinedIcon />} onClick={() => setIsNewPatient(true)} sx={{ mt: 1.5, color: '#4F46E5', fontWeight: 600, textTransform: 'none' }}>
              Новий пацієнт
            </Button>
          </Box>
        ) : (
          <Box sx={{ mb: 4, p: 4, bgcolor: '#F8FAFC', borderRadius: '24px' }}>
            <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 3 }}>
              <Typography variant="h6" sx={{ fontWeight: 700, color: '#151C22', fontSize: '1.1rem' }}>Реєстрація пацієнта</Typography>
              <Button startIcon={<ArrowBackIcon fontSize="small" />} onClick={() => setIsNewPatient(false)} size="small" sx={{ color: '#3525CD', fontWeight: 600, textTransform: 'none' }}>
                Вибрати існуючого
              </Button>
            </Box>
            <Grid container spacing={3}>
              <Grid xs={12} sm={6}>
                <Typography sx={figmaLabelStyles}>Прізвище</Typography>
                <TextField
                  fullWidth
                  placeholder="Шевченко"
                  sx={figmaWhiteInputStyles}
                  value={newPatientForm.lastName}
                  onChange={e => {
                    setNewPatientForm({ ...newPatientForm, lastName: e.target.value });
                    setFieldErrors({ ...fieldErrors, lastName: e.target.value.trim() === '' });
                  }}
                  error={fieldErrors.lastName}
                  helperText={fieldErrors.lastName ? "Прізвище обов'язкове" : ""}
                />
              </Grid>
              <Grid xs={12} sm={6}>
                <Typography sx={figmaLabelStyles}>Ім'я</Typography>
                <TextField
                  fullWidth
                  placeholder="Тарас"
                  sx={figmaWhiteInputStyles}
                  value={newPatientForm.firstName}
                  onChange={e => {
                    setNewPatientForm({ ...newPatientForm, firstName: e.target.value });
                    setFieldErrors({ ...fieldErrors, firstName: e.target.value.trim() === '' });
                  }}
                  error={fieldErrors.firstName}
                  helperText={fieldErrors.firstName ? "Ім'я обов'язкове" : ""}
                />
              </Grid>
              <Grid xs={12} sm={6}>
                <Typography sx={figmaLabelStyles}>Номер телефону</Typography>
                <MuiTelInput
                  fullWidth
                  defaultCountry="UA"
                  preferredCountries={['UA', 'PL', 'DE', 'US', 'GB']}
                  langOfCountryName="uk"
                  value={newPatientForm.phone || ''}
                  onChange={(value) => {
                    setNewPatientForm({ ...newPatientForm, phone: value });
                    setFieldErrors({ ...fieldErrors, phone: value.trim() !== '' && !validatePhoneNumber(value) });
                  }}
                  error={fieldErrors.phone}
                  helperText={fieldErrors.phone ? "Введіть коректний номер телефону" : ""}
                  sx={figmaWhiteInputStyles}
                />
              </Grid>
              <Grid xs={12} sm={6}>
                <Typography sx={figmaLabelStyles}>Дата народження</Typography>
                <DatePicker
                  value={newPatientForm.birthDate}
                  onChange={(newValue) => {
                    setNewPatientForm({ ...newPatientForm, birthDate: newValue });
                    setFieldErrors({ ...fieldErrors, birthDate: !isValidDate(newValue) });
                  }}
                  format="dd.MM.yyyy"
                  slotProps={{
                    textField: {
                      fullWidth: true,
                      sx: figmaWhiteInputStyles,
                      placeholder: 'ДД.ММ.РРРР',
                      error: fieldErrors.birthDate,
                      helperText: fieldErrors.birthDate ? "Виберіть коректну дату" : "",
                      InputProps: { startAdornment: (<InputAdornment position="start"><CalendarMonthIcon sx={{ color: '#8A94A6', fontSize: 20 }} /></InputAdornment>) }
                    }
                  }}
                />
              </Grid>
            </Grid>
          </Box>
        )}

        {/* БЛОК ЛІКАРЯ */}
        <Box sx={{ mb: 3 }}>
          <Typography sx={figmaLabelStyles}>Лікар</Typography>
          <Select
            fullWidth
            displayEmpty
            value={selectedDoctor}
            onChange={(e) => {
              setSelectedDoctor(e.target.value);
              setSelectedProcedure('');
              setFieldErrors({ ...fieldErrors, selectedDoctor: !e.target.value });
            }}
            sx={figmaInputStyles}
            error={fieldErrors.selectedDoctor}
          >
            <MenuItem value="" disabled>Оберіть лікаря...</MenuItem>
            {doctors?.map(doc => <MenuItem key={doc.id} value={doc.id}>{doc.name}</MenuItem>)}
          </Select>
          {fieldErrors.selectedDoctor && <Typography sx={{ color: '#d32f2f', fontSize: '0.75rem', mt: 0.5 }}>Виберіть лікаря</Typography>}
        </Box>

        {/* БЛОК ПРОЦЕДУРИ */}
        <Box sx={{ mb: 4 }}>
          <Typography sx={figmaLabelStyles}>Процедура</Typography>
          <Select
            fullWidth
            displayEmpty
            value={selectedProcedure}
            onChange={(e) => {
              setSelectedProcedure(e.target.value);
              setFieldErrors({ ...fieldErrors, selectedProcedure: !e.target.value });
            }}
            sx={figmaInputStyles}
            disabled={!selectedDoctor || isLoadingProcedures}
            error={fieldErrors.selectedProcedure}
          >
            <MenuItem value="" disabled>Оберіть процедуру...</MenuItem>
            {doctorProcedures.map(cat => [
              <ListSubheader key={`cat-${cat.categoryId}`}>{cat.categoryName}</ListSubheader>,
              ...cat.procedures.map(proc => (
                <MenuItem key={proc.id} value={proc.id} sx={{ pl: 4 }}>
                  {proc.name}
                </MenuItem>
              ))
            ])}
          </Select>
          {fieldErrors.selectedProcedure && <Typography sx={{ color: '#d32f2f', fontSize: '0.75rem', mt: 0.5 }}>Виберіть процедуру</Typography>}
        </Box>

        <Grid container spacing={2}>
          <Grid xs={12} md={4}>
            <Typography sx={figmaLabelStyles}>Дата</Typography>
            <DatePicker
              value={bookingDate}
              onChange={(newValue) => {
                setBookingDate(newValue);
                setFieldErrors({ ...fieldErrors, bookingDate: !isValidDate(newValue) });
              }}
              format="dd.MM.yyyy"
              slotProps={{
                textField: {
                  fullWidth: true,
                  sx: figmaInputStyles,
                  error: fieldErrors.bookingDate,
                  helperText: fieldErrors.bookingDate ? "Виберіть коректну дату" : "",
                }
              }}
            />
          </Grid>
          <Grid xs={12} md={4}>
            <Typography sx={figmaLabelStyles}>Час початку</Typography>
            <TimePicker
              value={startTime}
              onChange={(newValue) => {
                setStartTime(newValue);
                setFieldErrors({ ...fieldErrors, startTime: !isValidDate(newValue) });
              }}
              ampm={false}
              slotProps={{
                textField: {
                  fullWidth: true,
                  sx: figmaInputStyles,
                  error: fieldErrors.startTime,
                  helperText: fieldErrors.startTime ? "Виберіть коректний час" : "",
                }
              }}
            />
          </Grid>
          <Grid xs={12} md={4}>
            <Typography sx={figmaLabelStyles}>Час завершення</Typography>
            <TimePicker
              value={endTime}
              onChange={(newValue) => {
                setEndTime(newValue);
                setFieldErrors({ ...fieldErrors, endTime: !isValidDate(newValue) });
              }}
              readOnly={true}
              ampm={false}
              slotProps={{
                textField: {
                  fullWidth: true,
                  sx: { ...figmaInputStyles, opacity: 0.6 },
                  inputProps: { sx: { cursor: 'default' } },
                  error: fieldErrors.endTime,
                  helperText: fieldErrors.endTime ? "Виберіть коректний час" : "",
                }
              }}
            />
          </Grid>
        </Grid>
      </Box>

      <Box sx={{ p: 3, bgcolor: '#F6FAFF', display: 'flex', justifyContent: 'flex-end', gap: 2 }}>
        <Button onClick={onClose} sx={{ color: '#464555', fontWeight: 700, textTransform: 'none' }}>Скасувати</Button>
        <Button variant="contained" onClick={handleSave} disabled={isSaving} sx={{ bgcolor: '#4F46E5', borderRadius: '12px', px: 4, textTransform: 'none' }}>
          {isSaving ? 'Збереження...' : 'Зберегти запис'}
        </Button>
      </Box>
    </Dialog>
  );
};

export default BookingModal;