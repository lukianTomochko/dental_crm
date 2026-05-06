import React, { useEffect, useMemo, useState } from 'react';
import {
  Dialog, DialogTitle, DialogContent, DialogActions,
  Box, Grid, Stepper, Step, StepLabel,
  TextField, Typography, Button, IconButton, InputAdornment,
  Select, MenuItem, FormControl, InputLabel,
  Switch, Chip, CircularProgress, Alert, Snackbar,
  List, ListItemButton, ListItemText, Paper,
} from '@mui/material';
import CloseIcon from '@mui/icons-material/Close';
import VisibilityOutlinedIcon from '@mui/icons-material/VisibilityOutlined';
import VisibilityOffOutlinedIcon from '@mui/icons-material/VisibilityOffOutlined';
import PersonOutlineOutlinedIcon from '@mui/icons-material/PersonOutlineOutlined';
import AlternateEmailOutlinedIcon from '@mui/icons-material/AlternateEmailOutlined';
import LockOutlinedIcon from '@mui/icons-material/LockOutlined';
import LocalPhoneOutlinedIcon from '@mui/icons-material/LocalPhoneOutlined';
import LocationOnOutlinedIcon from '@mui/icons-material/LocationOnOutlined';
import MedicalServicesOutlinedIcon from '@mui/icons-material/MedicalServicesOutlined';
import SearchIcon from '@mui/icons-material/Search';
import DeleteOutlineOutlinedIcon from '@mui/icons-material/DeleteOutlineOutlined';
import AddIcon from '@mui/icons-material/Add';
import ArrowBackIcon from '@mui/icons-material/ArrowBack';
import ArrowForwardIcon from '@mui/icons-material/ArrowForward';
import CheckIcon from '@mui/icons-material/Check';
import { parse, isBefore, isEqual } from 'date-fns';

import {
  useCreateUserMutation,
  useUpdateUserMutation,
  useLazyGetUserDetailsQuery,
  useGetSupplyClinicsQuery,
  useGetSpecializationsQuery,
  useGetRoomsQuery,
  useLazyGetAllProceduresQuery,
} from '../../features/api/apiSlice';

// ============================================================
//   DESIGN TOKENS
// ============================================================
const PRIMARY = '#3525CD';
const SOFT_PRIMARY = '#EEF2FF';
const TEXT_PRIMARY = '#151C22';
const TEXT_MUTED = '#64748B';
const BORDER = '#E2E8F0';
const SOFT_BG = '#F8FAFC';
const DANGER = '#EF4444';
const FIELD_RADIUS = 14;
const CARD_RADIUS = 24;

// Internal role codes are English (matches Firestore values your app
// already uses, e.g. `role === 'Doctor'`). Labels stay Ukrainian.
const ROLES = [
  { value: 'Doctor',         label: 'Лікар' },
  { value: 'Admin',          label: 'Адміністратор' },
  { value: 'SupplyManager',  label: 'Менеджер з постачання' },
  { value: 'System',         label: 'Системний адміністратор' },
];

const WEEKDAYS = [
  'Понеділок', 'Вівторок', 'Середа', 'Четвер', 'Пʼятниця', 'Субота', 'Неділя',
];

const STEPS = ['Основна інформація', 'Графік роботи', 'Привʼязка процедур'];

// ============================================================
//   STYLES
// ============================================================
const fieldSx = {
  '& .MuiOutlinedInput-root': {
    bgcolor: '#FFFFFF',
    borderRadius: `${FIELD_RADIUS}px`,
    '& fieldset': { borderColor: BORDER },
    '&:hover fieldset': { borderColor: '#C3C0FF' },
    '&.Mui-focused fieldset': { borderColor: PRIMARY, borderWidth: '1.5px' },
  },
};
const labelSx = { fontSize: 12, fontWeight: 700, color: TEXT_MUTED, mb: 0.75, textTransform: 'none' };

// ============================================================
//   HELPERS
// ============================================================
const HHMM_RE = /^([01]\d|2[0-3]):[0-5]\d$/;
const parseHM = (s) => parse(s, 'HH:mm', new Date(2000, 0, 1));
const isValidShift = (start, end) => {
  if (!HHMM_RE.test(start) || !HHMM_RE.test(end)) return false;
  const a = parseHM(start);
  const b = parseHM(end);
  return isBefore(a, b) && !isEqual(a, b);
};

// ============================================================
//   STEP 1 — GENERAL INFO
// ============================================================
const Step1General = ({ form, setForm, errors, specializations, clinics, isDoctor, isEdit, lockClinic }) => {
  const [showPwd, setShowPwd] = useState(false);
  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }));

  return (
    <Box>
      <Typography sx={{ fontSize: 18, fontWeight: 800, color: TEXT_PRIMARY, mb: 0.5 }}>
        Крок 1: Основні дані співробітника
      </Typography>
      <Typography sx={{ fontSize: 13, color: TEXT_MUTED, mb: 2.5 }}>
        Заповніть контактні дані та виберіть системну роль для нового користувача.
      </Typography>

      <Grid container spacing={2}>
        <Grid item xs={12} sm={isDoctor ? 6 : 12}>
          <Typography sx={labelSx}>Роль в системі *</Typography>
          <FormControl fullWidth size="small" error={!!errors.role}>
            <Select
              value={form.role}
              onChange={set('role')}
              sx={{ ...fieldSx['& .MuiOutlinedInput-root'], borderRadius: `${FIELD_RADIUS}px` }}
              startAdornment={
                <InputAdornment position="start">
                  <MedicalServicesOutlinedIcon sx={{ color: TEXT_MUTED, fontSize: 20 }} />
                </InputAdornment>
              }
            >
              {ROLES.map((r) => (
                <MenuItem key={r.value} value={r.value}>{r.label}</MenuItem>
              ))}
            </Select>
          </FormControl>
        </Grid>

        {isDoctor && (
          <Grid item xs={12} sm={6}>
            <Typography sx={labelSx}>Спеціалізація *</Typography>
            <FormControl fullWidth size="small" error={!!errors.specializationId}>
              <Select
                value={form.specializationId || ''}
                onChange={set('specializationId')}
                displayEmpty
                sx={{ ...fieldSx['& .MuiOutlinedInput-root'], borderRadius: `${FIELD_RADIUS}px` }}
                startAdornment={
                  <InputAdornment position="start">
                    <MedicalServicesOutlinedIcon sx={{ color: TEXT_MUTED, fontSize: 20 }} />
                  </InputAdornment>
                }
              >
                <MenuItem value="" disabled>Оберіть спеціалізацію</MenuItem>
                {(specializations || []).map((s) => (
                  <MenuItem key={s.id} value={s.id}>{s.name}</MenuItem>
                ))}
              </Select>
            </FormControl>
          </Grid>
        )}

        <Grid item xs={12}>
          <Typography sx={labelSx}>Клініка *</Typography>
          <FormControl fullWidth size="small" error={!!errors.clinicId} disabled={lockClinic}>
            <Select
              value={form.clinicId || ''}
              onChange={set('clinicId')}
              displayEmpty
              disabled={lockClinic}
              sx={{ ...fieldSx['& .MuiOutlinedInput-root'], borderRadius: `${FIELD_RADIUS}px` }}
              startAdornment={
                <InputAdornment position="start">
                  <LocationOnOutlinedIcon sx={{ color: TEXT_MUTED, fontSize: 20 }} />
                </InputAdornment>
              }
            >
              <MenuItem value="" disabled>Оберіть клініку</MenuItem>
              {(clinics || []).map((c) => (
                <MenuItem key={c.id} value={c.id}>{c.name}</MenuItem>
              ))}
            </Select>
          </FormControl>
        </Grid>

        <Grid item xs={12}>
          <Typography sx={labelSx}>Прізвище та Імʼя *</Typography>
          <TextField
            fullWidth size="small" sx={fieldSx} error={!!errors.fullName}
            placeholder="Іванов Олександр"
            value={form.fullName}
            onChange={set('fullName')}
            InputProps={{
              startAdornment: (
                <InputAdornment position="start">
                  <PersonOutlineOutlinedIcon sx={{ color: TEXT_MUTED, fontSize: 20 }} />
                </InputAdornment>
              ),
            }}
          />
        </Grid>

        <Grid item xs={12} sm={6}>
          <Typography sx={labelSx}>Логін {isEdit ? '' : '*'}</Typography>
          <TextField
            fullWidth size="small" sx={fieldSx} error={!!errors.login}
            placeholder="ivanov_surg"
            value={form.login}
            onChange={set('login')}
            // Login embeds the synthetic Firebase email — changing it
            // would require recreating the auth account, so we lock it.
            disabled={isEdit}
            InputProps={{
              readOnly: isEdit,
              startAdornment: (
                <InputAdornment position="start">
                  <AlternateEmailOutlinedIcon sx={{ color: TEXT_MUTED, fontSize: 20 }} />
                </InputAdornment>
              ),
            }}
          />
        </Grid>

        <Grid item xs={12} sm={6}>
          <Typography sx={labelSx}>Пароль {isEdit ? '' : '*'}</Typography>
          <TextField
            fullWidth size="small" sx={fieldSx} error={!!errors.password}
            type={showPwd ? 'text' : 'password'}
            placeholder={isEdit ? 'Порожнє, щоб не змінювати' : 'мін. 6 символів'}
            value={form.password}
            onChange={set('password')}
            InputProps={{
              startAdornment: (
                <InputAdornment position="start">
                  <LockOutlinedIcon sx={{ color: TEXT_MUTED, fontSize: 20 }} />
                </InputAdornment>
              ),
              endAdornment: (
                <InputAdornment position="end">
                  <IconButton onClick={() => setShowPwd((v) => !v)} size="small" edge="end">
                    {showPwd ? <VisibilityOffOutlinedIcon /> : <VisibilityOutlinedIcon />}
                  </IconButton>
                </InputAdornment>
              ),
            }}
          />
        </Grid>

        <Grid item xs={12}>
          <Typography sx={labelSx}>Номер телефону *</Typography>
          <TextField
            fullWidth size="small" sx={fieldSx} error={!!errors.phone}
            placeholder="+38 050 123 45 67"
            value={form.phone}
            onChange={set('phone')}
            InputProps={{
              startAdornment: (
                <InputAdornment position="start">
                  <LocalPhoneOutlinedIcon sx={{ color: TEXT_MUTED, fontSize: 20 }} />
                </InputAdornment>
              ),
            }}
          />
        </Grid>
      </Grid>
    </Box>
  );
};

// ============================================================
//   STEP 2 — DOCTOR SCHEDULE
// ============================================================
const DayCard = ({ day, dayState, onToggle, onUpdate }) => {
  const active = dayState.active;
  const shifts = dayState.shifts;

  const addShift = () => {
    onUpdate({ ...dayState, shifts: [...shifts, { start: '09:00', end: '13:00' }] });
  };
  const removeShift = (idx) => {
    onUpdate({ ...dayState, shifts: shifts.filter((_, i) => i !== idx) });
  };
  const updateShift = (idx, key, value) => {
    onUpdate({
      ...dayState,
      shifts: shifts.map((s, i) => (i === idx ? { ...s, [key]: value } : s)),
    });
  };

  return (
    <Paper
      elevation={0}
      sx={{
        position: 'relative',
        p: 2,
        borderRadius: `${FIELD_RADIUS + 4}px`,
        border: `1px solid ${active ? '#C7D2FE' : BORDER}`,
        bgcolor: active ? SOFT_PRIMARY : '#FFFFFF',
        transition: 'background-color .15s, border-color .15s',
      }}
    >
      <Box sx={{ display: 'flex', alignItems: 'flex-start', gap: 2 }}>
        <Box
          sx={{
            width: 4, alignSelf: 'stretch', borderRadius: 4,
            bgcolor: active ? PRIMARY : 'transparent',
          }}
        />
        <Box sx={{ minWidth: 120 }}>
          <Typography sx={{ fontWeight: 800, color: TEXT_PRIMARY }}>{day}</Typography>
          <Typography sx={{ fontSize: 11, fontWeight: 800, letterSpacing: '0.05em', color: active ? PRIMARY : TEXT_MUTED, textTransform: 'uppercase' }}>
            {active ? (shifts.length > 1 ? `${shifts.length} зміни` : 'Робочий') : 'Вихідний'}
          </Typography>
        </Box>

        <Box sx={{ flex: 1, display: 'flex', flexDirection: 'column', gap: 1 }}>
          {!active && (
            <Typography sx={{ color: TEXT_MUTED, fontStyle: 'italic', fontSize: 13 }}>
              Немає запланованих змін
            </Typography>
          )}
          {active && shifts.map((s, idx) => (
            <Box key={idx} sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
              <TextField
                size="small"
                type="time"
                value={s.start}
                onChange={(e) => updateShift(idx, 'start', e.target.value)}
                sx={{ ...fieldSx, width: 120 }}
              />
              <Typography sx={{ color: TEXT_MUTED }}>—</Typography>
              <TextField
                size="small"
                type="time"
                value={s.end}
                onChange={(e) => updateShift(idx, 'end', e.target.value)}
                sx={{ ...fieldSx, width: 120 }}
              />
              {shifts.length > 1 && (
                <IconButton size="small" onClick={() => removeShift(idx)}>
                  <CloseIcon fontSize="small" sx={{ color: TEXT_MUTED }} />
                </IconButton>
              )}
            </Box>
          ))}
          {active && (
            <Button
              startIcon={<AddIcon />}
              onClick={addShift}
              sx={{ alignSelf: 'flex-start', textTransform: 'none', color: PRIMARY, fontWeight: 700 }}
            >
              Додати зміну
            </Button>
          )}
        </Box>

        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
          <Switch
            checked={active}
            onChange={(_, v) => onToggle(v)}
            sx={{
              '& .MuiSwitch-switchBase.Mui-checked': { color: PRIMARY },
              '& .MuiSwitch-switchBase.Mui-checked + .MuiSwitch-track': { backgroundColor: PRIMARY },
            }}
          />
          {active && (
            <IconButton size="small" onClick={() => onToggle(false)}>
              <DeleteOutlineOutlinedIcon fontSize="small" sx={{ color: TEXT_MUTED }} />
            </IconButton>
          )}
        </Box>
      </Box>
    </Paper>
  );
};

const Step2Schedule = ({ form, setForm, rooms, clinicName }) => {
  const setRoom = (e) => setForm((f) => ({ ...f, roomId: e.target.value }));

  const updateDay = (day, next) => {
    setForm((f) => ({ ...f, schedule: { ...f.schedule, [day]: next } }));
  };
  const toggleDay = (day, active) => {
    const cur = form.schedule[day] || { active: false, shifts: [] };
    if (active) {
      updateDay(day, { active: true, shifts: cur.shifts.length ? cur.shifts : [{ start: '09:00', end: '15:00' }] });
    } else {
      updateDay(day, { active: false, shifts: [] });
    }
  };

  return (
    <Box>
      <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', mb: 2 }}>
        <Box>
          <Typography sx={{ fontSize: 18, fontWeight: 800, color: TEXT_PRIMARY }}>
            Крок 2: Налаштування робочого графіка
          </Typography>
          <Typography sx={{ fontSize: 13, color: TEXT_MUTED, mt: 0.5 }}>
            Встановіть години прийому та кабінет для спеціаліста
          </Typography>
        </Box>
        {clinicName && (
          <Chip
            label={clinicName}
            sx={{ bgcolor: SOFT_PRIMARY, color: PRIMARY, fontWeight: 700 }}
          />
        )}
      </Box>

      <Box sx={{ mb: 2 }}>
        <Typography sx={labelSx}>Кабінет (для всього графіка) *</Typography>
        <FormControl fullWidth size="small">
          <Select
            value={form.roomId || ''}
            onChange={setRoom}
            displayEmpty
            sx={{ ...fieldSx['& .MuiOutlinedInput-root'], borderRadius: `${FIELD_RADIUS}px` }}
          >
            <MenuItem value="" disabled>Оберіть кабінет цієї клініки</MenuItem>
            {(rooms || []).map((r) => (
              <MenuItem key={r.RoomID} value={r.RoomID}>
                Кабінет №{r.RoomNumber}
              </MenuItem>
            ))}
          </Select>
        </FormControl>
      </Box>

      <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1.25 }}>
        {WEEKDAYS.map((day) => (
          <DayCard
            key={day}
            day={day}
            dayState={form.schedule[day] || { active: false, shifts: [] }}
            onToggle={(v) => toggleDay(day, v)}
            onUpdate={(next) => updateDay(day, next)}
          />
        ))}
      </Box>
    </Box>
  );
};

// ============================================================
//   STEP 3 — PROCEDURES
// ============================================================
const Step3Procedures = ({ form, setForm }) => {
  const [search, setSearch] = useState('');
  const [trigger, { data: procs, isFetching }] = useLazyGetAllProceduresQuery();

  // Debounced search
  useEffect(() => {
    const t = setTimeout(() => trigger(search.trim()), 250);
    return () => clearTimeout(t);
  }, [search, trigger]);

  const selectedIds = form.procedureIds || [];
  const selectedSet = useMemo(() => new Set(selectedIds), [selectedIds]);
  const selectedItems = form.selectedProcedures || [];

  const toggle = (proc) => {
    setForm((f) => {
      const has = (f.procedureIds || []).includes(proc.id);
      return has
        ? {
            ...f,
            procedureIds: f.procedureIds.filter((id) => id !== proc.id),
            selectedProcedures: (f.selectedProcedures || []).filter((p) => p.id !== proc.id),
          }
        : {
            ...f,
            procedureIds: [...(f.procedureIds || []), proc.id],
            selectedProcedures: [...(f.selectedProcedures || []), proc],
          };
    });
  };

  return (
    <Box>
      <Typography sx={{ fontSize: 18, fontWeight: 800, color: TEXT_PRIMARY, mb: 0.5 }}>
        Крок 3: Вибір процедур
      </Typography>
      <Typography sx={{ fontSize: 13, color: TEXT_MUTED, mb: 2 }}>
        Виберіть процедури, які цей лікар має право виконувати
      </Typography>

      <TextField
        fullWidth
        size="small"
        placeholder="Пошук процедури…"
        value={search}
        onChange={(e) => setSearch(e.target.value)}
        sx={fieldSx}
        InputProps={{
          startAdornment: (
            <InputAdornment position="start">
              <SearchIcon sx={{ color: TEXT_MUTED }} />
            </InputAdornment>
          ),
        }}
      />

      {selectedItems.length > 0 && (
        <Box sx={{ mt: 2, display: 'flex', flexWrap: 'wrap', gap: 0.75 }}>
          {selectedItems.map((p) => (
            <Chip
              key={p.id}
              label={p.name}
              onDelete={() => toggle(p)}
              sx={{ bgcolor: SOFT_PRIMARY, color: PRIMARY, fontWeight: 600 }}
            />
          ))}
        </Box>
      )}

      <Paper
        elevation={0}
        sx={{
          mt: 2,
          maxHeight: 280,
          overflowY: 'auto',
          border: `1px solid ${BORDER}`,
          borderRadius: `${FIELD_RADIUS}px`,
        }}
      >
        {isFetching && (
          <Box sx={{ p: 2, textAlign: 'center' }}>
            <CircularProgress size={20} />
          </Box>
        )}
        {!isFetching && (procs?.length ?? 0) === 0 && (
          <Box sx={{ p: 2, color: TEXT_MUTED, textAlign: 'center', fontSize: 13 }}>
            Нічого не знайдено
          </Box>
        )}
        <List disablePadding>
          {(procs || []).map((p) => {
            const isSelected = selectedSet.has(p.id);
            return (
              <ListItemButton
                key={p.id}
                onClick={() => toggle(p)}
                sx={{ borderBottom: `1px solid ${BORDER}`, '&:last-of-type': { borderBottom: 'none' } }}
              >
                <ListItemText
                  primary={p.name}
                  primaryTypographyProps={{ fontWeight: 600, color: TEXT_PRIMARY }}
                />
                {p.category && (
                  <Chip size="small" label={p.category} sx={{ bgcolor: SOFT_PRIMARY, color: PRIMARY, mr: 1 }} />
                )}
                {isSelected && <CheckIcon sx={{ color: PRIMARY }} />}
              </ListItemButton>
            );
          })}
        </List>
      </Paper>
    </Box>
  );
};

// ============================================================
//   ROOT WIZARD
// ============================================================
const initialForm = {
  // Step 1
  role: 'Doctor',
  fullName: '',
  login: '',
  password: '',
  phone: '',
  clinicId: '',
  specializationId: '',
  // Step 2
  roomId: '',
  schedule: WEEKDAYS.reduce((acc, d) => {
    acc[d] = { active: false, shifts: [] };
    return acc;
  }, {}),
  // Step 3
  procedureIds: [],
  selectedProcedures: [],
};

const CreateUserWizard = ({
  open,
  onClose,
  onCreated,
  // Edit-mode props. When `mode === 'edit'` and `editUid` is set, the
  // wizard fetches the user's full profile (Firestore + SQL doctor
  // data) on open and switches the submit handler to PUT /users/:uid.
  mode = 'create',
  editUid = null,
  // Create-mode pre-fill. When the wizard is opened from a specific
  // clinic page (e.g. ClinicStaffList), we want the new employee to
  // be bound to that clinic without forcing the admin to pick it
  // again. `lockClinic` additionally disables the Clinic select so
  // the choice can't be accidentally changed.
  prefillClinicId = null,
  lockClinic = false,
}) => {
  const isEdit = mode === 'edit' && !!editUid;

  const [activeStep, setActiveStep] = useState(0);
  const [form, setForm] = useState(initialForm);
  const [errors, setErrors] = useState({});
  const [toast, setToast] = useState({ open: false, severity: 'success', message: '' });

  const isDoctor = form.role === 'Doctor';

  // Lookups
  const { data: clinicsData } = useGetSupplyClinicsQuery();
  const clinics = clinicsData || [];
  const { data: specializations } = useGetSpecializationsQuery(undefined, { skip: !isDoctor });
  const { data: rooms } = useGetRoomsQuery(form.clinicId, { skip: !isDoctor || !form.clinicId });

  const [createUser, { isLoading: isCreating }] = useCreateUserMutation();
  const [updateUser, { isLoading: isUpdating }] = useUpdateUserMutation();
  const [fetchUserDetails, { isFetching: isFetchingDetails }] = useLazyGetUserDetailsQuery();

  const isSubmitting = isCreating || isUpdating;

  // Reset / prefill on open. In edit mode we hydrate the form from
  // the backend so the schedule + procedure ids round-trip exactly.
  useEffect(() => {
    if (!open) return;
    setErrors({});
    setActiveStep(0);

    if (!isEdit) {
      // Honour the prefilled clinic so the admin doesn't have to
      // re-pick it when launching the wizard from a clinic context.
      setForm({
        ...initialForm,
        clinicId: prefillClinicId != null ? String(prefillClinicId) : '',
      });
      return;
    }

    setForm(initialForm);
    (async () => {
      try {
        const u = await fetchUserDetails(editUid).unwrap();
        const scheduleMap = WEEKDAYS.reduce((acc, d) => {
          acc[d] = { active: false, shifts: [] };
          return acc;
        }, {});
        for (const day of u.schedule || []) {
          if (scheduleMap[day.day]) {
            scheduleMap[day.day] = {
              active: (day.shifts || []).length > 0,
              shifts: day.shifts || [],
            };
          }
        }
        setForm({
          role: u.role || 'Doctor',
          fullName: u.fullName || '',
          login: u.login || '',
          password: '', // optional in edit mode
          phone: u.phone || '',
          clinicId: u.clinicId ?? '',
          specializationId: u.doctorData?.specializationId ?? '',
          roomId: u.doctorData?.roomId ?? '',
          schedule: scheduleMap,
          // Backend hydrates the full procedure objects on
          // GET /users/:uid (see users.service.getUserDetails) so the
          // step-3 chips render real names immediately. We still keep
          // a defensive fallback for older payload shapes.
          procedureIds:
            (u.procedures && u.procedures.map((p) => p.id)) || u.procedureIds || [],
          selectedProcedures:
            (u.procedures && u.procedures.map((p) => ({
              id: p.id,
              name: p.name,
              price: p.price,
              category: p.category,
            }))) ||
            (u.procedureIds || []).map((id) => ({ id, name: `#${id}` })),
        });
      } catch (err) {
        const msg = err?.data?.message || err?.error || 'Не вдалося завантажити користувача';
        setToast({ open: true, severity: 'error', message: String(msg) });
      }
    })();
  }, [open, isEdit, editUid, fetchUserDetails, prefillClinicId]);

  // ---- Validation ----
  const validateStep1 = () => {
    const e = {};
    if (!form.role) e.role = true;
    if (!form.fullName.trim()) e.fullName = true;
    if (!form.login.trim()) e.login = true;
    // In edit mode the password is optional; only validate length
    // when the admin actually typed a new one.
    if (!isEdit) {
      if (!form.password || form.password.length < 6) e.password = true;
    } else if (form.password && form.password.length < 6) {
      e.password = true;
    }
    if (!form.phone.trim()) e.phone = true;
    if (!form.clinicId) e.clinicId = true;
    if (isDoctor && !form.specializationId) e.specializationId = true;
    setErrors(e);
    return Object.keys(e).length === 0;
  };

  const validateStep2 = () => {
    if (!form.roomId) {
      setToast({ open: true, severity: 'error', message: 'Оберіть кабінет для лікаря' });
      return false;
    }
    let hasAny = false;
    for (const day of WEEKDAYS) {
      const ds = form.schedule[day];
      if (!ds?.active) continue;
      if (!ds.shifts.length) {
        setToast({ open: true, severity: 'error', message: `Додайте принаймні одну зміну у ${day}` });
        return false;
      }
      for (const s of ds.shifts) {
        if (!isValidShift(s.start, s.end)) {
          setToast({ open: true, severity: 'error', message: `Некоректна зміна у ${day}` });
          return false;
        }
      }
      hasAny = true;
    }
    if (!hasAny) {
      setToast({ open: true, severity: 'error', message: 'Активуйте хоча б один робочий день' });
      return false;
    }
    return true;
  };

  // ---- Submit ----
  const submit = async () => {
    if (!validateStep1()) {
      setActiveStep(0);
      return;
    }
    if (isDoctor && !validateStep2()) {
      setActiveStep(1);
      return;
    }

    const userData = {
      role: form.role,
      fullName: form.fullName.trim(),
      phone: form.phone.trim(),
      clinicId: Number(form.clinicId),
    };
    // Login is immutable in edit mode (see Step 1).
    if (!isEdit) userData.login = form.login.trim();
    // Password optional in edit mode — only forward when filled.
    if (form.password) userData.password = form.password;

    const payload = { userData };

    if (isDoctor) {
      payload.doctorData = {
        specializationId: Number(form.specializationId),
        roomId: Number(form.roomId),
      };
      payload.schedule = WEEKDAYS
        .filter((d) => form.schedule[d]?.active && form.schedule[d].shifts.length)
        .map((d) => ({
          day: d,
          shifts: form.schedule[d].shifts.map((s) => ({ start: s.start, end: s.end })),
        }));
      payload.procedureIds = form.procedureIds || [];
    }

    try {
      const res = isEdit
        ? await updateUser({ uid: editUid, ...payload }).unwrap()
        : await createUser(payload).unwrap();
      setToast({
        open: true,
        severity: 'success',
        message: isEdit
          ? `Користувача ${res.fullName} оновлено`
          : `Користувача ${res.fullName} створено`,
      });
      onCreated?.(res);
      onClose?.();
    } catch (err) {
      const msg =
        err?.data?.message ||
        err?.error ||
        (isEdit ? 'Не вдалося оновити користувача' : 'Не вдалося створити користувача');
      setToast({ open: true, severity: 'error', message: String(msg) });
    }
  };

  // ---- Step navigation ----
  const handleNext = () => {
    if (activeStep === 0) {
      if (!validateStep1()) return;
      // Non-doctors finish at step 1.
      if (!isDoctor) return submit();
      setActiveStep(1);
    } else if (activeStep === 1) {
      if (!validateStep2()) return;
      setActiveStep(2);
    } else {
      submit();
    }
  };

  const handleBack = () => setActiveStep((s) => Math.max(0, s - 1));

  // ---- Header / footer text ----
  const totalSteps = isDoctor ? 3 : 1;
  const isLastStep = activeStep === totalSteps - 1;
  const primaryLabel = isLastStep
    ? isEdit
      ? (isDoctor ? 'Зберегти зміни' : 'Зберегти')
      : (isDoctor ? 'Завершити та Створити' : 'Створити')
    : 'Далі';

  const clinicName = clinics.find((c) => Number(c.id) === Number(form.clinicId))?.name || '';
  const titleSuffix = isDoctor && activeStep > 0 ? ': Лікар' : '';
  const dialogTitle = isEdit
    ? `Редагування користувача${titleSuffix}`
    : `Створення нового користувача${titleSuffix}`;

  return (
    <>
      <Dialog
        open={open}
        onClose={onClose}
        maxWidth="md"
        fullWidth
        PaperProps={{
          sx: {
            borderRadius: `${CARD_RADIUS}px`,
            overflow: 'hidden',
          },
        }}
      >
        <DialogTitle
          sx={{
            display: 'flex', alignItems: 'center', justifyContent: 'space-between',
            px: 3, py: 2.5,
            borderBottom: `1px solid ${BORDER}`,
          }}
        >
          <Typography sx={{ fontWeight: 800, fontSize: 20, color: TEXT_PRIMARY }}>
            {dialogTitle}
          </Typography>
          <IconButton onClick={onClose} size="small">
            <CloseIcon />
          </IconButton>
        </DialogTitle>

        <DialogContent sx={{ p: 3, bgcolor: '#FFFFFF' }}>
          {isDoctor && (
            <Box sx={{ mb: 3 }}>
              <Stepper
                activeStep={activeStep}
                alternativeLabel
                sx={{
                  '& .MuiStepIcon-root.Mui-active': { color: PRIMARY },
                  '& .MuiStepIcon-root.Mui-completed': { color: PRIMARY },
                  '& .MuiStepLabel-label.Mui-active': { color: PRIMARY, fontWeight: 700 },
                }}
              >
                {STEPS.map((label) => (
                  <Step key={label}>
                    <StepLabel>{label}</StepLabel>
                  </Step>
                ))}
              </Stepper>
            </Box>
          )}

          {activeStep === 0 && (
            <Step1General
              form={form}
              setForm={setForm}
              errors={errors}
              specializations={specializations}
              clinics={clinics}
              isDoctor={isDoctor}
              isEdit={isEdit}
              // Lock the clinic select when the wizard was launched
              // from a clinic page — the prefilled clinicId must not
              // be changed in that flow.
              lockClinic={lockClinic && !isEdit}
            />
          )}

          {isDoctor && activeStep === 1 && (
            <Step2Schedule
              form={form}
              setForm={setForm}
              rooms={rooms}
              clinicName={clinicName}
            />
          )}

          {isDoctor && activeStep === 2 && (
            <Step3Procedures form={form} setForm={setForm} />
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
          <Button onClick={onClose} sx={{ color: TEXT_MUTED, textTransform: 'none', fontWeight: 700 }}>
            Скасувати
          </Button>
          <Box sx={{ display: 'flex', gap: 1.5 }}>
            {isDoctor && activeStep > 0 && (
              <Button
                onClick={handleBack}
                startIcon={<ArrowBackIcon />}
                variant="outlined"
                sx={{
                  textTransform: 'none', fontWeight: 700, borderRadius: '999px',
                  px: 2.5, color: PRIMARY, borderColor: PRIMARY,
                  '&:hover': { borderColor: PRIMARY, bgcolor: SOFT_PRIMARY },
                }}
              >
                Назад
              </Button>
            )}
            <Button
              onClick={handleNext}
              disabled={isSubmitting || isFetchingDetails}
              variant="contained"
              endIcon={!isLastStep ? <ArrowForwardIcon /> : null}
              sx={{
                bgcolor: PRIMARY, color: '#FFF',
                textTransform: 'none', fontWeight: 700, borderRadius: '999px',
                px: 3, boxShadow: '0px 8px 20px rgba(53, 37, 205, 0.25)',
                '&:hover': { bgcolor: '#2A1DB0' },
              }}
            >
              {isSubmitting
                ? (isEdit ? 'Збереження…' : 'Створення…')
                : primaryLabel}
            </Button>
          </Box>
        </DialogActions>
      </Dialog>

      <Snackbar
        open={toast.open}
        autoHideDuration={4000}
        onClose={() => setToast((t) => ({ ...t, open: false }))}
        anchorOrigin={{ vertical: 'top', horizontal: 'center' }}
      >
        <Alert
          severity={toast.severity}
          onClose={() => setToast((t) => ({ ...t, open: false }))}
          sx={{ borderRadius: '12px' }}
        >
          {toast.message}
        </Alert>
      </Snackbar>
    </>
  );
};

export default CreateUserWizard;
