import React, { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { useSelector } from 'react-redux';
import {
  Box, Typography, IconButton, Tabs, Tab, CircularProgress,
  Paper, Button, Grid, Divider, TextField, InputAdornment
} from '@mui/material';

import ChevronLeftIcon from '@mui/icons-material/ChevronLeft';
import ChevronRightIcon from '@mui/icons-material/ChevronRight';
import CalendarMonthIcon from '@mui/icons-material/CalendarMonth';
import FilterListIcon from '@mui/icons-material/FilterList';
import MoreVertIcon from '@mui/icons-material/MoreVert';
import PlayArrowIcon from '@mui/icons-material/PlayArrow';
import PeopleAltOutlinedIcon from '@mui/icons-material/PeopleAltOutlined';
import HistoryOutlinedIcon from '@mui/icons-material/HistoryOutlined';

import { DatePicker } from '@mui/x-date-pickers/DatePicker';
import { LocalizationProvider } from '@mui/x-date-pickers/LocalizationProvider';
import { AdapterDateFns } from '@mui/x-date-pickers/AdapterDateFns';
import { uk } from 'date-fns/locale';
import EditIcon from '@mui/icons-material/Edit';
import SearchIcon from '@mui/icons-material/Search';
import AddIcon from '@mui/icons-material/Add';
import AccessTimeIcon from '@mui/icons-material/AccessTime';
import DeleteOutlinedIcon from '@mui/icons-material/DeleteOutlined';

import EditScheduleModal from '../components/Modals/EditScheduleModal';
import AppointmentFilterModal from '../components/Modals/AppointmentFilterModal';
import ConfirmModal from '../components/Modals/ConfirmModal';
import {
  useGetDoctorScheduleQuery,
  useGetProcedureCategoriesQuery,
  useStartAppointmentMutation,
  useCancelAppointmentMutation,
  useGetDoctorWeeklyScheduleQuery,
  useGetRoomsQuery,
  useUpdateDoctorScheduleMutation,
  useRemoveDoctorProcedureMutation,
  useGetDoctorProceduresQuery
} from '../features/api/apiSlice';
import { io } from 'socket.io-client';
import AppointmentMenu from '../components/Menus/AppointmentMenu';
import BookingModal from '../components/Modals/BookingModal';

import AddProceduresModal from '../components/Modals/AddProceduresModal';
import { useGetAvailableProceduresQuery, useAddProceduresToDoctorMutation } from '../features/api/apiSlice';

// СТИЛІ КАРТОК ПРИЙОМІВ
const getStatusStyles = (status) => {
  switch (status) {
    case 'Виконано': return { pillBg: '#F1F5F9', pillText: '#64748B', border: 'transparent' };
    case 'Виконується': return { pillBg: '#E1F8E8', pillText: '#1A9E47', border: '#3525CD', isPulse: true };
    case 'Скасовано': return { pillBg: '#FFF1F2', pillText: '#E11D48', border: 'transparent', isCancelled: true };
    case 'Заплановано': default: return { pillBg: '#F1F5F9', pillText: '#64748B', border: 'transparent' };
  }
};

const DoctorProfilePage = () => {
  const { id } = useParams(); // Отримуємо ID лікаря з URL
  const navigate = useNavigate();
  const { role, user } = useSelector((state) => state.auth); // 'Admin' або 'Doctor'
  // Strict scoping: never fall back to clinic 1. The page should
  // refuse to render until the auth state has resolved a clinicId.
  const currentClinicId = user?.clinicId ?? null;

  const [currentDate, setCurrentDate] = useState(new Date());
  const [activeTab, setActiveTab] = useState(0); // 0 - Мої записи, 1 - Мій графік, 2 - Мої процедури

  // === СТАНИ ДЛЯ ПРОЦЕДУР ===
  const [procSearchQuery, setProcSearchQuery] = useState('');
  const [confirmConfig, setConfirmConfig] = useState({ open: false, title: '', message: '', onConfirm: null, danger: false, confirmText: 'Підтвердити' });
  const [procedureError, setProcedureError] = useState('');

  // Завантажуємо процедури (тільки якщо відкрита 3-тя вкладка, тобто index 2)
  const { data: proceduresData = [], isLoading: isProceduresLoading } = useGetDoctorProceduresQuery(id, {
    skip: activeTab !== 2
  });
  const [removeProcedure] = useRemoveDoctorProcedureMutation();

  // Локальний пошук: фільтруємо категорії та процедури
  const filteredProceduresData = proceduresData.map(category => {
    const filteredProcs = category.procedures.filter(p =>
      p.name.toLowerCase().includes(procSearchQuery.toLowerCase())
    );
    return { ...category, procedures: filteredProcs };
  }).filter(category => category.procedures.length > 0); // Ховаємо пусті категорії

  // Обробник видалення
  const handleDeleteProcedure = (procedureId) => {
    setConfirmConfig({
      open: true,
      title: 'Видалення процедури',
      message: 'Ви впевнені, що хочете видалити цю процедуру у лікаря?',
      danger: true,
      confirmText: 'Видалити',
      onConfirm: async () => {
        setProcedureError('');
        try {
          await removeProcedure({ doctorId: id, procedureId }).unwrap();
        } catch (e) {
          console.error("Помилка при видаленні:", e);
          setProcedureError(e?.data?.message || 'Помилка при видаленні процедури');
          setTimeout(() => setProcedureError(''), 5000); // Зникає через 5 секунд
        }
      }
    });
  };

  const [isEditScheduleModalOpen, setIsEditScheduleModalOpen] = useState(false);
  const [scheduleError, setScheduleError] = useState('');

  const handleSaveSchedule = async (payload) => {
    setScheduleError('');
    try {
      await updateSchedule({ doctorId: id, data: payload }).unwrap();
      setIsEditScheduleModalOpen(false); // Закриваємо при успіху
    } catch (err) {
      // Виводимо помилку конфлікту (з бекенду)
      setScheduleError(err?.data?.message || 'Помилка при збереженні графіка');
      setTimeout(() => setScheduleError(''), 5000); // Зникає через 5 секунд
    }
  };

  // Rooms must be scoped to the same clinic as the logged-in user.
  // The earlier literal `1` would have leaked Clinic-1 rooms into the
  // "Edit Schedule" modal for any other branch.
  const { data: rawRooms = [] } = useGetRoomsQuery(currentClinicId, {
    skip: !currentClinicId,
  });

  // Прибираємо дублікати за номером і сортуємо для зручності.
  const rooms = rawRooms && rawRooms.length > 0
    ? [...rawRooms].sort((a, b) => (a.RoomNumber || '').localeCompare(b.RoomNumber || ''))
    : [];

  const [updateSchedule, { isLoading: isUpdatingSchedule }] = useUpdateDoctorScheduleMutation();

  // Стани для фільтрів
  const [filterAnchorEl, setFilterAnchorEl] = useState(null);
  const [filters, setFilters] = useState({ statuses: [], category: 'all', timeFrom: null, timeTo: null });

  // Завантажуємо категорії
  const { data: categoriesData } = useGetProcedureCategoriesQuery();
  const categories = categoriesData?.map(c => ({ id: c.ProcedureCategoryID, name: c.ProcedureCategoryName })) || [];

  // Форматування дати для бекенду
  const isValidDate = currentDate instanceof Date && !isNaN(currentDate);
  const localDateString = isValidDate
    ? `${currentDate.getFullYear()}-${String(currentDate.getMonth() + 1).padStart(2, '0')}-${String(currentDate.getDate()).padStart(2, '0')}`
    : new Date().toISOString().split('T')[0];

  const { data, isLoading, isError, refetch } = useGetDoctorScheduleQuery({ doctorId: id, date: localDateString });

  const { data: weeklyData, isLoading: isWeeklyLoading } = useGetDoctorWeeklyScheduleQuery(id, {
    skip: activeTab !== 1
  });

  const [startAppointment] = useStartAppointmentMutation();
  const [cancelAppointment] = useCancelAppointmentMutation();

  const [anchorEl, setAnchorEl] = useState(null);
  const [selectedAppointment, setSelectedAppointment] = useState(null);

  useEffect(() => {
    const socket = io('http://localhost:3000'); // Порт твого бекенду

    socket.on('scheduleUpdated', () => {
      console.log('Дані лікаря оновлено через WebSocket');
      // ТЕПЕР ПРОСТО ВИКЛИКАЄМО refetch(), БЕЗ RELOAD!
      refetch();
    });

    return () => socket.disconnect();
  }, [id, refetch]);

  const [isAddProcModalOpen, setIsAddProcModalOpen] = useState(false);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [selectedSlotData, setSelectedSlotData] = useState(null);

  // Отримуємо доступні процедури
  const { data: availableProcs = [] } = useGetAvailableProceduresQuery(id, {
    skip: !isAddProcModalOpen // Завантажуємо тільки коли модалка відкрита
  });

  const [addProcedures, { isLoading: isAddingProcs }] = useAddProceduresToDoctorMutation();


  if (isLoading) return <Box sx={{ display: 'flex', justifyContent: 'center', p: 5 }}><CircularProgress /></Box>;
  if (isError) return <Typography color="error" sx={{ p: 3 }}>Помилка завантаження даних лікаря.</Typography>;

  const doctor = data?.doctor;
  const shift = data?.shift;
  const appointments = data?.appointments || [];

  const handleSaveNewProcedures = async (procedureIds) => {
    try {
      await addProcedures({ doctorId: id, procedureIds }).unwrap();
      setIsAddProcModalOpen(false);
    } catch (err) {
      console.error("Помилка при додаванні процедур:", err);
    }
  };

  // === ФІЛЬТРАЦІЯ ===
  const filteredAppointments = appointments.filter(app => {
    // 1. Статус
    if (filters.statuses.length > 0 && !filters.statuses.includes(app.status)) return false;

    // 2. Категорія
    if (filters.category !== 'all' && app.categoryId !== filters.category) return false;

    // 3. Час
    const appStart = new Date(app.startTime);
    if (filters.timeFrom) {
      const from = new Date(filters.timeFrom);
      if (appStart.getHours() < from.getHours() || (appStart.getHours() === from.getHours() && appStart.getMinutes() < from.getMinutes())) return false;
    }
    if (filters.timeTo) {
      const to = new Date(filters.timeTo);
      if (appStart.getHours() > to.getHours() || (appStart.getHours() === to.getHours() && appStart.getMinutes() > to.getMinutes())) return false;
    }

    return true;
  });

  // === АНАЛІТИКА ===
  const totalPatients = filteredAppointments.length;
  const completedAppointments = filteredAppointments.filter(a => a.status === 'Виконано').length;
  const activeBookingId = data?.activeBookingId;

  // Розрахунок завантаженості (сума тривалості всіх прийомів / тривалість зміни)
  let workloadPercent = 0;
  if (shift?.start && shift?.end) {
    const shiftStart = new Date(shift.start);
    const shiftEnd = new Date(shift.end);
    const shiftDurationMins = (shiftEnd - shiftStart) / 60000;

    const bookedMins = filteredAppointments.reduce((acc, app) => {
      return acc + ((new Date(app.endTime) - new Date(app.startTime)) / 60000);
    }, 0);

    workloadPercent = shiftDurationMins > 0 ? Math.round((bookedMins / shiftDurationMins) * 100) : 0;
    if (workloadPercent > 100) workloadPercent = 100;
  }



  // Обробники дат
  const handlePrevDay = () => setCurrentDate(prev => {
    const d = new Date(prev);
    d.setDate(d.getDate() - 1);
    return d;
  });
  const handleNextDay = () => setCurrentDate(prev => {
    const d = new Date(prev);
    d.setDate(d.getDate() + 1);
    return d;
  });

  // --- ОБРОБНИКИ МЕНЮ ---
  const handleOpenMenu = (event, app) => {
    setAnchorEl(event.currentTarget);
    setSelectedAppointment(app);
  };

  const handleCloseMenu = () => {
    setAnchorEl(null);
    setSelectedAppointment(null);
  };

  const handleStart = async (appointmentId) => {
    try {
      await startAppointment(appointmentId).unwrap();
      handleCloseMenu();
      // Повідомлення про успіх (Toast) можна додати тут
    } catch (err) {
      console.error("Помилка старту:", err);
    }
  };

  const handleCancel = (appointmentId) => {
    setConfirmConfig({
      open: true,
      title: 'Скасування запису',
      message: 'Ви впевнені, що хочете скасувати цей запис?',
      danger: true,
      confirmText: 'Скасувати запис',
      onConfirm: async () => {
        try {
          await cancelAppointment(appointmentId).unwrap();
          handleCloseMenu();
        } catch (err) {
          console.error("Помилка скасування:", err);
        }
      }
    });
  };

  return (
    <LocalizationProvider dateAdapter={AdapterDateFns} adapterLocale={uk}>
      <Box sx={{ bgcolor: '#F8FAFC' }}>

        {/* ШАПКА ТА ВКАЛДКИ */}
        <Box sx={{ mb: 4 }}>
          <Typography variant="h4" sx={{ fontWeight: 800, color: '#151C22', mb: 0.5, fontFamily: 'Manrope' }}>
            Особистий кабінет: {doctor?.name}
          </Typography>
          <Typography variant="body2" sx={{ color: '#8A94A6', mb: 3 }}>
            {doctor?.specialization}
          </Typography>

          <Tabs
            value={activeTab}
            onChange={(e, val) => setActiveTab(val)}
            sx={{
              minHeight: 'auto', borderBottom: '1px solid #E2E8F0',
              '& .MuiTab-root': { textTransform: 'none', fontWeight: 700, fontSize: '1rem', color: '#8A94A6', minHeight: 'auto', py: 1.5, px: 3 },
              '& .Mui-selected': { color: '#3525CD !important' },
              '& .MuiTabs-indicator': { bgcolor: '#3525CD', height: '3px', borderRadius: '3px 3px 0 0' }
            }}
          >
            <Tab label="Мої записи" />
            <Tab label="Мій графік" />
            <Tab label="Мої процедури" />
          </Tabs>
        </Box>

        {/* ВМІСТ ВКАЛДКИ 1: МОЇ ЗАПИСИ */}
        {activeTab === 0 && (
          <>
            {/* Навігація по датах */}
            <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', mb: 3, bgcolor: '#FFFFFF', p: 1.5, borderRadius: '24px', boxShadow: '0px 4px 20px rgba(21, 28, 34, 0.03)' }}>
              <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                <IconButton onClick={handlePrevDay}><ChevronLeftIcon /></IconButton>

                <DatePicker
                  value={currentDate}
                  onChange={(newDate) => {
                    // Перевіряємо, чи введена дата коректна
                    if (newDate && !isNaN(newDate.getTime())) {
                      setCurrentDate(newDate);
                    } else {
                      // Якщо ввели "абракадабру" або стерли — повертаємо сьогоднішній день
                      setCurrentDate(new Date());
                    }
                  }}
                  format="EEE, d MMMM yyyy"
                  slotProps={{
                    textField: {
                      variant: 'standard',
                      InputProps: {
                        disableUnderline: true,
                        // Додаємо іконку прямо всередину поля вводу (як у SchedulePage)
                        startAdornment: <CalendarMonthIcon sx={{ color: '#151C22', mr: 1.5, fontSize: 20 }} />,
                        sx: {
                          fontWeight: 700,
                          fontSize: '1.1rem',
                          color: '#151C22',
                          width: '280px', // Трохи розширили, щоб влізла іконка
                          cursor: 'text', // Курсор тепер показує, що можна вводити текст
                          fontFamily: 'Manrope',
                          textTransform: 'capitalize'
                        }
                      }
                    }
                  }}
                />

                <IconButton onClick={handleNextDay}><ChevronRightIcon /></IconButton>
              </Box>

              <Box sx={{ display: 'flex', gap: 1, pr: 1 }}>
                {/* Залишили тільки іконку фільтрів, праву іконку календаря прибрали */}
                <IconButton onClick={(e) => setFilterAnchorEl(e.currentTarget)} sx={{ color: '#8A94A6' }}>
                  <FilterListIcon fontSize="small" />
                </IconButton>
              </Box>
            </Box>

            {/* СПИСОК ПРИЙОМІВ */}
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2, mb: 2, height: '360px', overflowY: 'auto', pr: 1 }}>
              {filteredAppointments.length === 0 ? (
                <Typography sx={{ textAlign: 'center', color: '#8A94A6', py: 4 }}>На цей день немає записів</Typography>
              ) : (
                filteredAppointments.map(app => {
                  const style = getStatusStyles(app.status);
                  const formatTime = (d) => new Date(d).toLocaleTimeString('uk-UA', { hour: '2-digit', minute: '2-digit' });
                  const isActive = app.status === 'Виконується';

                  return (
                    <Paper key={app.id} elevation={0} sx={{
                      display: 'flex', alignItems: 'center', p: 2, borderRadius: '20px',
                      boxShadow: isActive ? '0px 10px 30px rgba(53, 37, 205, 0.1)' : '0px 4px 15px rgba(21, 28, 34, 0.03)',
                      borderLeft: `6px solid ${style.border}`, bgcolor: '#FFFFFF', transition: 'all 0.2s'
                    }}>
                      <Box sx={{ width: '100px', display: 'flex', flexDirection: 'column', opacity: style.isCancelled ? 0.6 : 1 }}>
                        <Typography variant="subtitle2" sx={{ fontWeight: isActive ? 800 : 700, color: isActive ? '#3525CD' : '#151C22', textDecoration: style.isCancelled ? 'line-through' : 'none' }}>
                          {formatTime(app.startTime)}
                        </Typography>
                        <Typography variant="caption" sx={{ color: '#8A94A6', fontWeight: 600, fontSize: '0.75rem', textDecoration: style.isCancelled ? 'line-through' : 'none' }}>
                          {formatTime(app.endTime)}
                        </Typography>
                      </Box>

                      <Box sx={{ flexGrow: 1, px: 2, borderLeft: '1px solid #F0F4F8', opacity: style.isCancelled ? 0.6 : 1 }}>
                        <Typography variant="body2" sx={{ fontWeight: 700, color: '#151C22', mb: 0.25, textDecoration: style.isCancelled ? 'line-through' : 'none' }}>
                          {app.patientName}
                        </Typography>
                        <Typography variant="caption" sx={{ color: '#8A94A6', fontSize: '0.8rem', textDecoration: style.isCancelled ? 'line-through' : 'none' }}>
                          {app.procedureName}
                        </Typography>
                      </Box>

                      <Box sx={{ display: 'flex', alignItems: 'center', gap: 2 }}>
                        <Box sx={{ bgcolor: style.pillBg, px: 1.5, py: 0.5, borderRadius: '12px', display: 'flex', alignItems: 'center', gap: 0.75 }}>
                          {isActive && <Box sx={{ width: 5, height: 5, borderRadius: '50%', bgcolor: '#1A9E47' }} />}
                          <Typography variant="caption" sx={{ fontWeight: 700, color: style.pillText, textTransform: 'uppercase', fontSize: '0.7rem' }}>
                            {isActive ? 'Прийом триває' : app.status}
                          </Typography>
                        </Box>
                        {/* ТУТ БУДЕ AppointmentMenu (Три крапки) */}
                        <IconButton onClick={(e) => handleOpenMenu(e, app)}>
                          <MoreVertIcon />
                        </IconButton>
                      </Box>
                    </Paper>
                  );
                })
              )}
            </Box>

            {/* НИЖНЯ ПАНЕЛЬ: ДАШБОРД */}
            <Grid container spacing={2} sx={{ mt: 'auto', mb: -4 }}>
              {/* Картка завантаженості */}
              <Grid xs={12} md={4}>
                <Paper elevation={0} sx={{ bgcolor: '#3525CD', p: 2, borderRadius: '20px', color: '#FFFFFF', width: '300px', height: '120px', display: 'flex', flexDirection: 'column', justifyContent: 'center' }}>
                  <Typography variant="caption" sx={{ opacity: 0.8, mb: 0.5, fontWeight: 600 }}>Завантаженість дня</Typography>
                  <Typography variant="h4" sx={{ fontWeight: 700, mb: 1, color: 'rgba(255,255,255,0.9)' }}>{workloadPercent}%</Typography>
                  <Box sx={{ height: '6px', bgcolor: 'rgba(255,255,255,0.2)', borderRadius: '3px', mb: 1, overflow: 'hidden' }}>
                    <Box sx={{ width: `${workloadPercent}%`, height: '100%', bgcolor: '#FFFFFF', borderRadius: '3px' }} />
                  </Box>
                </Paper>
              </Grid>

              {/* Картка статистики */}
              <Grid xs={12} md={4}>
                <Paper elevation={0} sx={{ bgcolor: '#FFFFFF', p: 2, borderRadius: '20px', width: '300px', height: '120px', display: 'flex', flexDirection: 'column', justifyContent: 'center', gap: 1.5 }}>
                  <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5 }}>
                    <Box sx={{ p: 1, bgcolor: '#E5EDFF', borderRadius: '12px', color: '#3525CD', display: 'flex' }}><PeopleAltOutlinedIcon fontSize="small" /></Box>
                    <Box>
                      <Typography variant="caption" sx={{ color: '#8A94A6', fontWeight: 600, fontSize: '0.7rem' }}>Всього пацієнтів</Typography>
                      <Typography variant="h6" sx={{ fontWeight: 800, color: '#151C22', lineHeight: 1 }}>{totalPatients}</Typography>
                    </Box>
                  </Box>
                  <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5 }}>
                    <Box sx={{ p: 1, bgcolor: '#FFF4E0', borderRadius: '12px', color: '#D18B14', display: 'flex' }}><HistoryOutlinedIcon fontSize="small" /></Box>
                    <Box>
                      <Typography variant="caption" sx={{ color: '#8A94A6', fontWeight: 600, fontSize: '0.7rem' }}>Завершено прийомів</Typography>
                      <Typography variant="h6" sx={{ fontWeight: 800, color: '#151C22', lineHeight: 1 }}>{completedAppointments}</Typography>
                    </Box>
                  </Box>
                </Paper>
              </Grid>

            </Grid>

            {/* Кнопка активного прийому (з'являється тільки якщо є такий прийом) */}
            {activeBookingId && (
              <Button
                variant="contained"
                startIcon={<PlayArrowIcon />}
                onClick={() => navigate(`/appointments/${activeBookingId}/session`)} // Використовуємо глобальний ID                
                sx={{
                  position: 'absolute',
                  bottom: 32,
                  right: 32,
                  bgcolor: '#3525CD',
                  height: '48px',
                  borderRadius: '24px',
                  textTransform: 'none',
                  px: 4,
                  fontSize: '1rem',
                  fontWeight: 700,
                  boxShadow: '0px 10px 30px rgba(53, 37, 205, 0.3)',
                  zIndex: 10,
                  '&:hover': { bgcolor: '#2b1eb3' }
                }}
              >
                Переглянути активний прийом
              </Button>
            )}
          </>
        )}
        {/* ВМІСТ ВКАЛДКИ 2: МІЙ ГРАФІК */}
        {activeTab === 1 && (
          <Box sx={{ bgcolor: '#F8FAFC', borderRadius: '32px', p: 4 }}>
            {isWeeklyLoading ? (
              <Box sx={{ display: 'flex', justifyContent: 'center', p: 5 }}><CircularProgress /></Box>
            ) : (
              <>
                {/* ШАПКА ВКАЛДКИ */}
                <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 4 }}>
                  <Box sx={{ display: 'flex', alignItems: 'center', gap: 2 }}>
                    <Box sx={{ width: '4px', height: '24px', bgcolor: '#3525CD', borderRadius: '4px' }} />
                    <Typography variant="h5" sx={{ fontWeight: 800, color: '#151C22', fontFamily: 'Manrope' }}>
                      Графік роботи
                    </Typography>
                  </Box>

                  {/* Кнопка відображається ТІЛЬКИ для Адміна */}
                  {role === 'Admin' && (
                    <Button
                      variant="contained"
                      startIcon={<EditIcon />}
                      onClick={() => { setScheduleError(''); setIsEditScheduleModalOpen(true); }}
                      sx={{
                        bgcolor: '#3525CD', borderRadius: '24px', py: 1.5, px: 3,
                        textTransform: 'none', fontWeight: 700, boxShadow: '0px 8px 20px rgba(53, 37, 205, 0.25)',
                        '&:hover': { bgcolor: '#2b1eb3' }
                      }}
                    >
                      Редагувати графік
                    </Button>
                  )}
                </Box>

                {/* СПИСОК ДНІВ */}
                <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2, mb: 5 }}>
                  {['Понеділок', 'Вівторок', 'Середа', 'Четвер', 'П\'ятниця', 'Субота', 'Неділя'].map(dayName => {
                    const daySchedule = weeklyData?.schedule?.find(s => s.day === dayName);
                    // Перевіряємо, чи є в цей день хоча б одна зміна
                    const isWorking = daySchedule && daySchedule.shifts && daySchedule.shifts.length > 0;

                    const formatTime = (dateStr) => {
                      if (!dateStr) return '';
                      if (typeof dateStr === 'string' && dateStr.includes(':') && dateStr.length === 5) {
                        return dateStr;
                      }
                      const d = new Date(dateStr);
                      if (isNaN(d.getTime())) return dateStr;
                      return `${d.getUTCHours().toString().padStart(2, '0')}:${d.getUTCMinutes().toString().padStart(2, '0')}`;
                    };

                    return (
                      <Box key={dayName} sx={{
                        display: 'flex', alignItems: 'center', p: isWorking ? 3 : 2,
                        bgcolor: isWorking ? '#FFFFFF' : 'transparent',
                        borderRadius: '24px',
                        boxShadow: isWorking ? '0px 4px 20px rgba(21, 28, 34, 0.03)' : 'none',
                        position: 'relative', overflow: 'hidden'
                      }}>
                        {/* Синя смужка зліва для робочих днів */}
                        {isWorking && <Box sx={{ position: 'absolute', left: 0, top: 0, bottom: 0, width: '4px', bgcolor: '#3525CD' }} />}

                        <Box sx={{ flexGrow: 1, pl: isWorking ? 2 : 1 }}>
                          {isWorking && <Typography variant="caption" sx={{ color: '#3525CD', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '1px', mb: 0.5, display: 'block' }}>Робочий день</Typography>}
                          <Typography variant="h6" sx={{ fontWeight: 800, color: isWorking ? '#151C22' : '#8A94A6' }}>
                            {dayName}
                          </Typography>
                        </Box>

                        {isWorking ? (
                          <Box sx={{ display: 'flex', gap: 2, flexWrap: 'wrap' }}>
                            {/* Рендеримо всі зміни через map */}
                            {daySchedule.shifts.map((shift, idx) => (
                              <Box key={idx} sx={{ bgcolor: '#F0F4F8', borderRadius: '20px', px: 3, py: 1.5, textAlign: 'center' }}>
                                <Typography sx={{ fontWeight: 800, color: '#3525CD', mb: 0.5 }}>
                                  {formatTime(shift.startTime)} - {formatTime(shift.endTime)}
                                </Typography>
                                <Typography variant="caption" sx={{ color: '#464555', fontWeight: 600 }}>
                                  Кабінет №{weeklyData?.roomNumber}
                                </Typography>
                              </Box>
                            ))}
                          </Box>
                        ) : (
                          <Box sx={{ bgcolor: '#E2E8F0', borderRadius: '20px', px: 3, py: 1 }}>
                            <Typography variant="caption" sx={{ fontWeight: 700, color: '#464555', textTransform: 'uppercase' }}>Вихідний</Typography>
                          </Box>
                        )}
                      </Box>
                    );
                  })}
                </Box>

                {/* ФУТЕР ІЗ ПІДРАХУНКОМ */}
                <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end', borderTop: '1px solid #E2E8F0', pt: 4 }}>
                  <Box sx={{ display: 'flex', gap: 6 }}>
                    <Box>
                      <Typography variant="caption" sx={{ color: '#8A94A6', fontWeight: 600, display: 'block', mb: 0.5 }}>Загалом годин/тиждень</Typography>
                      <Typography variant="h5" sx={{ fontWeight: 800, color: '#151C22' }}>
                        {/* Динамічний підрахунок годин */}
                        {(() => {
                          const parseToMinutes = (t) => {
                            if (typeof t === 'string' && t.includes(':')) {
                              const [h, m] = t.split(':').map(Number);
                              return h * 60 + m;
                            }
                            const d = new Date(t);
                            if (isNaN(d.getTime())) return 0;
                            // Використовуємо UTC, бо бекенд віддає час у UTC форматі для графіка
                            return d.getUTCHours() * 60 + d.getUTCMinutes();
                          };

                          let totalMinutes = 0;
                          weeklyData?.schedule?.forEach(day => {
                            day.shifts?.forEach(shift => {
                              if (shift.startTime && shift.endTime) {
                                totalMinutes += (parseToMinutes(shift.endTime) - parseToMinutes(shift.startTime));
                              }
                            });
                          });

                          const totalHrs = totalMinutes / 60;
                          // Показуємо .5 якщо є половина години, інакше ціле число
                          return totalHrs % 1 === 0 ? totalHrs : totalHrs.toFixed(1);
                        })()} годин
                      </Typography>
                    </Box>
                    <Box>
                      <Typography variant="caption" sx={{ color: '#8A94A6', fontWeight: 600, display: 'block', mb: 0.5 }}>Активні кабінети</Typography>
                      <Box sx={{ display: 'flex', gap: 1 }}>
                        <Box sx={{ bgcolor: '#E2E8F0', px: 1.5, py: 0.5, borderRadius: '8px' }}>
                          <Typography variant="caption" sx={{ fontWeight: 800, color: '#464555' }}>№{weeklyData?.roomNumber}</Typography>
                        </Box>
                      </Box>
                    </Box>
                  </Box>

                  <Box sx={{ bgcolor: '#F0F4F8', borderRadius: '24px', px: 3, py: 2 }}>
                    <Typography variant="caption" sx={{ color: '#3525CD', fontWeight: 700, textTransform: 'uppercase', display: 'block', mb: 0.5 }}>Локація</Typography>
                    <Typography variant="body2" sx={{ fontWeight: 800, color: '#151C22' }}>{weeklyData?.location}</Typography>
                  </Box>
                </Box>
              </>
            )}
          </Box>
        )}

        {/* ВМІСТ ВКЛАДКИ 3: МОЇ ПРОЦЕДУРИ */}
        {activeTab === 2 && (
          <Box sx={{ bgcolor: '#F8FAFC', borderRadius: '32px', p: 4 }}>

            {/* ШАПКА ТА ПОШУК */}
            <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 4 }}>
              <Box sx={{ display: 'flex', alignItems: 'center', gap: 2 }}>
                <Box sx={{ width: '4px', height: '24px', bgcolor: '#3525CD', borderRadius: '4px' }} />
                <Typography variant="h5" sx={{ fontWeight: 800, color: '#151C22', fontFamily: 'Manrope' }}>
                  Мої процедури
                </Typography>
              </Box>

              <Box sx={{ display: 'flex', gap: 2, alignItems: 'center' }}>
                <TextField
                  placeholder="Пошук процедури..."
                  variant="outlined"
                  size="small"
                  value={procSearchQuery}
                  onChange={(e) => setProcSearchQuery(e.target.value)}
                  InputProps={{
                    startAdornment: <InputAdornment position="start"><SearchIcon sx={{ color: '#8A94A6' }} /></InputAdornment>,
                    sx: { bgcolor: '#FFFFFF', borderRadius: '16px', '& fieldset': { borderColor: '#E2E8F0' }, fontWeight: 600 }
                  }}
                  sx={{ width: '280px' }}
                />
                <Button
                  variant="contained"
                  startIcon={<AddIcon />}
                  sx={{
                    bgcolor: '#3525CD', borderRadius: '16px', textTransform: 'none',
                    fontWeight: 700, py: 1.2, px: 3, boxShadow: '0px 8px 20px rgba(53, 37, 205, 0.25)',
                    '&:hover': { bgcolor: '#2b1eb3' }
                  }}
                  onClick={() => setIsAddProcModalOpen(true)}
                >
                  Додати процедури
                </Button>
              </Box>
            </Box>

            {procedureError && (
              <Box sx={{ bgcolor: '#FFF1F2', color: '#E11D48', p: 2, borderRadius: '16px', mb: 3, fontWeight: 600, display: 'flex', alignItems: 'center', gap: 1.5 }}>
                {procedureError}
              </Box>
            )}

            {/* СПИСОК ПРОЦЕДУР */}
            {isProceduresLoading ? (
              <Box sx={{ display: 'flex', justifyContent: 'center', p: 5 }}><CircularProgress /></Box>
            ) : filteredProceduresData.length === 0 ? (
              <Typography sx={{ color: '#8A94A6', textAlign: 'center', py: 5, fontWeight: 600 }}>
                {procSearchQuery ? 'За вашим запитом нічого не знайдено' : 'У лікаря ще немає доданих процедур'}
              </Typography>
            ) : (
              <Box sx={{ display: 'flex', flexDirection: 'column', gap: 5 }}>
                {filteredProceduresData.map(category => (
                  <Box key={category.categoryId}>
                    <Typography variant="h6" sx={{ fontWeight: 800, color: '#151C22', mb: 2 }}>
                      {category.categoryName}
                    </Typography>

                    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1.5 }}>
                      {category.procedures.map(proc => (
                        <Box key={proc.id} sx={{
                          display: 'flex', justifyContent: 'space-between', alignItems: 'center',
                          bgcolor: '#FFFFFF', p: 2, px: 3, borderRadius: '20px',
                          border: '1px solid #E2E8F0', transition: 'all 0.2s',
                          '&:hover': { borderColor: '#CBD5E1', boxShadow: '0px 4px 15px rgba(21, 28, 34, 0.05)' }
                        }}>
                          <Box>
                            <Typography sx={{ fontWeight: 700, color: '#151C22', fontSize: '1.05rem', mb: 0.5 }}>
                              {proc.name}
                            </Typography>
                            <Box sx={{ display: 'flex', gap: 3 }}>
                              <Typography variant="body2" sx={{ color: '#8A94A6', fontWeight: 600, display: 'flex', alignItems: 'center', gap: 0.5 }}>
                                <AccessTimeIcon sx={{ fontSize: 16 }} /> {proc.duration} хв
                              </Typography>
                              <Typography variant="body2" sx={{ color: '#3525CD', fontWeight: 800 }}>
                                {proc.price} грн
                              </Typography>
                            </Box>
                          </Box>

                          <IconButton
                            onClick={() => handleDeleteProcedure(proc.id)}
                            sx={{ color: '#8A94A6', transition: 'all 0.2s', '&:hover': { color: '#E11D48', bgcolor: 'rgba(225, 29, 72, 0.08)' } }}
                          >
                            <DeleteOutlinedIcon />
                          </IconButton>
                        </Box>
                      ))}
                    </Box>
                  </Box>
                ))}
              </Box>
            )}
          </Box>
        )}

        <AppointmentMenu
          anchorEl={anchorEl}
          open={Boolean(anchorEl)}
          onClose={handleCloseMenu}
          appointment={selectedAppointment}
          onStart={handleStart}
          hasActiveAppointment={!!activeBookingId}
          onCancel={handleCancel}
          onEdit={(app) => {
            setSelectedSlotData(app);
            setIsModalOpen(true);
            handleCloseMenu();
          }}
        />

        <BookingModal
          open={isModalOpen}
          onClose={() => setIsModalOpen(false)}
          initialData={selectedSlotData}
          doctors={[{ id: doctor?.id, name: doctor?.name }]}
        />

        <EditScheduleModal
          open={isEditScheduleModalOpen}
          onClose={() => setIsEditScheduleModalOpen(false)}
          initialSchedule={weeklyData?.schedule}
          initialRoomId={weeklyData?.roomId}
          doctorName={doctor?.name}
          rooms={rooms}
          onSave={handleSaveSchedule}
          isSaving={isUpdatingSchedule}
          errorMsg={scheduleError}
        />
      </Box>

      <AppointmentFilterModal
        anchorEl={filterAnchorEl}
        onClose={() => setFilterAnchorEl(null)}
        categories={categories}
        currentFilters={filters}
        onApply={(newFilters) => setFilters(newFilters)}
      />

      <AddProceduresModal
        open={isAddProcModalOpen}
        onClose={() => setIsAddProcModalOpen(false)}
        doctorId={id}
        availableProcedures={availableProcs}
        onSave={handleSaveNewProcedures}
        isSaving={isAddingProcs}
      />

      <ConfirmModal
        open={confirmConfig.open}
        onClose={() => setConfirmConfig({ ...confirmConfig, open: false })}
        onConfirm={confirmConfig.onConfirm}
        title={confirmConfig.title}
        message={confirmConfig.message}
        danger={confirmConfig.danger}
        confirmText={confirmConfig.confirmText}
      />
    </LocalizationProvider>
  );
};

export default DoctorProfilePage;