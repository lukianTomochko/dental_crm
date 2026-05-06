import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useSelector } from 'react-redux';
import { Box, Typography, IconButton, Paper, CircularProgress, Alert, Tooltip } from '@mui/material';
import ChevronLeftIcon from '@mui/icons-material/ChevronLeft';
import ChevronRightIcon from '@mui/icons-material/ChevronRight';
import CheckBoxOutlineBlankIcon from '@mui/icons-material/CheckBoxOutlineBlank';
import CheckBoxIcon from '@mui/icons-material/CheckBox';
import AddCircleOutlinedIcon from '@mui/icons-material/AddCircleOutlined';
import MoreVertIcon from '@mui/icons-material/MoreVert';
import CheckCircleOutlinedIcon from '@mui/icons-material/CheckCircleOutlined';
import CalendarMonthIcon from '@mui/icons-material/CalendarMonth';
import InfoOutlinedIcon from '@mui/icons-material/InfoOutlined';
import FilterListIcon from '@mui/icons-material/FilterList';

import { LocalizationProvider } from '@mui/x-date-pickers/LocalizationProvider';
import { AdapterDateFns } from '@mui/x-date-pickers/AdapterDateFns';
import { DatePicker } from '@mui/x-date-pickers/DatePicker';
import { uk } from 'date-fns/locale';
import { io } from 'socket.io-client';

import { useGetDailyScheduleQuery, useStartAppointmentMutation, useCancelAppointmentMutation, useLazyGetAppointmentDetailsQuery } from '../features/api/apiSlice';
import BookingModal from '../components/Modals/BookingModal';
import AppointmentMenu from '../components/Menus/AppointmentMenu';
import AppointmentFilterModal from '../components/Modals/AppointmentFilterModal';
import PaymentModal from '../components/Modals/PaymentModal';
import { useGetProcedureCategoriesQuery } from '../features/api/apiSlice';

const PIXELS_PER_MINUTE = 2;
const SLOT_MINUTES = 30;
const SLOT_HEIGHT = SLOT_MINUTES * PIXELS_PER_MINUTE;

const calculateHeight = (startTime, endTime) => {
  const start = new Date(startTime);
  const end = new Date(endTime);
  const durationMinutes = (end - start) / 60000;
  return durationMinutes * PIXELS_PER_MINUTE;
};

// Підтримуємо декілька змін на день (напр. 09:00–13:00 + 14:00–18:00 з обідньою перервою).
// Слот вважається робочим, якщо він потрапляє хоча б в одну зі змін.
const isWorkingHour = (timeString, shifts) => {
  if (!shifts || !Array.isArray(shifts) || shifts.length === 0) return false;
  const [slotH, slotM] = timeString.split(':').map(Number);
  const slotMinutesTotal = slotH * 60 + slotM;

  return shifts.some(shift => {
    if (!shift || !shift.start || !shift.end) return false;
    const startD = new Date(shift.start);
    const endD = new Date(shift.end);
    const startMinutesTotal = startD.getUTCHours() * 60 + startD.getUTCMinutes();
    const endMinutesTotal = endD.getUTCHours() * 60 + endD.getUTCMinutes();
    return slotMinutesTotal >= startMinutesTotal && slotMinutesTotal < endMinutesTotal;
  });
};

const SchedulePage = () => {
  const navigate = useNavigate();
  const [currentDate, setCurrentDate] = useState(new Date());
  const [showAll, setShowAll] = useState(false);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [selectedSlotData, setSelectedSlotData] = useState(null);
  const [menuAnchor, setMenuAnchor] = useState(null);
  const [selectedApp, setSelectedApp] = useState(null);

  const [startAppointment] = useStartAppointmentMutation();
  const [cancelAppointment] = useCancelAppointmentMutation();

  const [paymentInvoice, setPaymentInvoice] = useState(null);
  const [fetchAppointmentDetails] = useLazyGetAppointmentDetailsQuery();

  const handlePayment = async (app) => {
    try {
      const details = await fetchAppointmentDetails(app.id).unwrap();
      const payableProcedures = (details.timeline || [])
        .filter((t) => t.statusId === 4)
        .map((t) => ({ name: t.name, price: t.price, time: t.time, doctorName: t.doctorName }));
      setPaymentInvoice({
        appointmentId: details.appointmentId,
        patientName: details.patient?.name || app.patientName,
        amount: payableProcedures.reduce((s, p) => s + (p.price || 0), 0),
        procedures: payableProcedures,
      });
    } catch {
      setPaymentInvoice({
        appointmentId: app.id,
        patientName: app.patientName,
        amount: 0,
        procedures: [],
      });
    }
  };

  // Pull the logged-in user's clinic. Schedule data MUST be scoped to
  // their branch — never fall back to a hard-coded clinic, otherwise
  // a doctor/admin from clinic B would see clinic A's grid.
  const clinicId = useSelector((s) => s.auth.user?.clinicId ?? null);

  // Стани для фільтрів
  const [filterAnchorEl, setFilterAnchorEl] = useState(null);
  const [filters, setFilters] = useState({ statuses: [], category: 'all', timeFrom: null, timeTo: null });

  // Завантажуємо категорії
  const { data: categoriesData } = useGetProcedureCategoriesQuery();
  const categories = categoriesData?.map(c => ({ id: c.ProcedureCategoryID, name: c.ProcedureCategoryName })) || [];

  // Перевіряємо, чи дата є об'єктом Date і чи вона валідна
  const isValidDate = currentDate instanceof Date && !isNaN(currentDate);

  // Якщо дата невалідна, використовуємо сьогоднішню дату для запиту, щоб не крашити сайт
  const localDateString = isValidDate
    ? `${currentDate.getFullYear()}-${String(currentDate.getMonth() + 1).padStart(2, '0')}-${String(currentDate.getDate()).padStart(2, '0')}`
    : new Date().toISOString().split('T')[0];

  const { data, isLoading, isError, refetch } = useGetDailyScheduleQuery(
    { date: localDateString, clinicId },
    { skip: !clinicId },
  );

  // WebSocket підключення
  useEffect(() => {
    const socket = io('http://localhost:3000'); // Вкажи свій порт бекенду

    // Слухаємо подію оновлення розкладу
    socket.on('scheduleUpdated', () => {
      console.log('Розклад оновлено через WebSocket!');
      refetch(); // Примусово перезавантажуємо дані з сервера
    });

    // Слухаємо старт прийому (наприклад, для повідомлення-тосту)
    socket.on('appointmentStarted', (appointmentData) => {
      // Тут можна вивести гарний Toast
      console.log(`Прийом ${appointmentData.appointmentId} почато для лікаря ${appointmentData.doctorId}`);
    });

    return () => socket.disconnect(); // Вимикаємо при переході на іншу сторінку
  }, [refetch]);

  const handleOpenMenu = (event, app) => {
    event.stopPropagation();
    setMenuAnchor(event.currentTarget);
    setSelectedApp(app);
  };

  const handleCloseMenu = () => {
    setMenuAnchor(null);
    setSelectedApp(null);
  };

  const handleStart = async (id) => {
    try {
      await startAppointment(id).unwrap();
      handleCloseMenu();
    } catch (err) {
      alert("Помилка при старті прийому");
    }
  };

  const handlePrevDay = () => {
    const newDate = new Date(currentDate);
    newDate.setDate(currentDate.getDate() - 1);
    setCurrentDate(newDate);
  };

  const handleNextDay = () => {
    const newDate = new Date(currentDate);
    newDate.setDate(currentDate.getDate() + 1);
    setCurrentDate(newDate);
  };

  if (isLoading) return <Box sx={{ display: 'flex', justifyContent: 'center', p: 4 }}><CircularProgress /></Box>;
  if (isError) return <Alert severity="error">Помилка завантаження розкладу</Alert>;

  const doctors = data?.doctors || [];
  const rawAppointments = data?.appointments || [];
  const activeDoctorIds = data?.activeDoctorIds || [];

  const appointments = rawAppointments.filter(app => {
    // 1. "Всі записи" перемикач (якщо false - ховаємо Виконано)
    if (!showAll && (app.status === 'Виконано' || app.status === 'Скасовано')) return false;

    // 2. Фільтр по статусах (якщо вибрані)
    if (filters.statuses.length > 0 && !filters.statuses.includes(app.status)) return false;

    // 3. Фільтр по категоріях
    if (filters.category !== 'all' && app.categoryId !== filters.category) return false;

    // 4. Фільтр по часу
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

  let startHour = data?.clinicHours?.start ?? 9;
  let endHour = data?.clinicHours?.end ?? 18;

  // Розширюємо сітку на основі ЗМІН лікарів (навіть якщо у них ще немає прийомів).
  // Інакше при порожньому розкладі ми б показували лише 09:00–18:00, попри те,
  // що лікар працює, наприклад, до 20:00.
  doctors.forEach(doc => {
    (doc.shifts || []).forEach(shift => {
      if (!shift?.end) return;
      const endD = new Date(shift.end);
      let shiftEndHour = endD.getUTCHours();
      if (endD.getUTCMinutes() > 0) shiftEndHour += 1; // 20:30 -> малюємо до 21:00
      if (shiftEndHour > endHour) endHour = shiftEndHour;
    });
  });

  if (rawAppointments.length > 0) {
    const maxEndTime = Math.max(...rawAppointments.map(app => new Date(app.endTime).getTime()));
    const maxEndDate = new Date(maxEndTime);
    let latestHour = maxEndDate.getHours();
    if (maxEndDate.getMinutes() > 0) latestHour += 1;
    if (latestHour > endHour) endHour = latestHour;
  }

  const TOTAL_SLOTS = (endHour - startHour) * (60 / SLOT_MINUTES);

  const calculateTopOffset = (timeString) => {
    const date = new Date(timeString);
    const hours = date.getHours();
    const minutes = date.getMinutes();
    const totalMinutesFromStart = ((hours - startHour) * 60) + minutes;
    return totalMinutesFromStart * PIXELS_PER_MINUTE;
  };

  const timeLabels = [];
  let currentRow = 2;
  for (let i = startHour; i < endHour; i++) {
    timeLabels.push({ time: `${i.toString().padStart(2, '0')}:00`, row: currentRow++ });
    timeLabels.push({ time: `${i.toString().padStart(2, '0')}:30`, row: currentRow++ });
  }

  const getCardStyle = (status) => {
    switch (status) {
      case 'Виконано': return { bg: '#E1F8E8', border: '#24D164', text: '#1A9E47' };
      case 'Очікує оплати': return { bg: '#FFF4E0', border: '#F5A623', text: '#D18B14' };
      case 'Скасовано': return { bg: '#FFF1F2', border: '#E11D48', text: '#E11D48', isCancelled: true };
      case 'Заплановано': default: return { bg: '#E5EDFF', border: '#4F46E5', text: '#3525CD' };
      case 'Виконується':
        return { bg: '#F5F3FF', border: '#7C3AED', text: '#5B21B6' };
    }
  };



  return (
    <LocalizationProvider dateAdapter={AdapterDateFns} adapterLocale={uk}>
      <Box sx={{ display: 'flex', flexDirection: 'column', height: 'calc(100vh - 80px)', overflow: 'hidden' }}>

        <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 3, flexShrink: 0 }}>
          <Box>
            <Typography variant="h4" sx={{ mb: 1, fontFamily: 'Manrope', fontWeight: 700 }}>Розклад на сьогодні</Typography>

            <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5 }}>
              <IconButton size="small" onClick={handlePrevDay} sx={{ color: '#3525CD' }}>
                <ChevronLeftIcon />
              </IconButton>

              {/*  Додано формат дня тижня та textTransform */}
              <DatePicker
                value={currentDate}
                onChange={(newDate) => setCurrentDate(newDate)}
                format="EEE, d MMMM yyyy" // "Понеділок, 15 травня 2026"
                slotProps={{
                  textField: {
                    variant: 'standard',
                    InputProps: {
                      disableUnderline: true,
                      startAdornment: <CalendarMonthIcon sx={{ color: '#3525CD', mr: 1, fontSize: 20 }} />,
                      sx: {
                        color: '#3525CD',
                        fontWeight: 700,
                        fontSize: '1.25rem',
                        cursor: 'pointer',
                        fontFamily: 'Manrope',
                        textTransform: 'capitalize',
                        width: '370px',
                        minWidth: '370px',
                        maxWidth: '100%'
                      }
                    }
                  }
                }}
              />

              <IconButton size="small" onClick={handleNextDay} sx={{ color: '#3525CD' }}>
                <ChevronRightIcon />
              </IconButton>
            </Box>
          </Box>

          <Box sx={{ display: 'flex', alignItems: 'center', gap: 3 }}>
            <Box
              onClick={() => setShowAll(!showAll)}
              sx={{ display: 'flex', alignItems: 'center', gap: 1, color: showAll ? '#3525CD' : '#8A94A6', cursor: 'pointer', userSelect: 'none', transition: 'color 0.2s', '&:hover': { color: '#3525CD' } }}
            >
              {showAll ? <CheckBoxIcon fontSize="small" /> : <CheckBoxOutlineBlankIcon fontSize="small" />}
              <Typography variant="body2" sx={{ fontWeight: 600 }}>Всі записи</Typography>
            </Box>

            <IconButton
              onClick={(e) => setFilterAnchorEl(e.currentTarget)}
              sx={{ color: filters.statuses.length > 0 || filters.category !== 'all' || filters.timeFrom || filters.timeTo ? '#3525CD' : '#8A94A6', bgcolor: 'transparent' }}
            >
              <FilterListIcon fontSize="small" />
            </IconButton>
          </Box>
        </Box>

        {/* ЗОНА СІТКИ */}
        <Box sx={{ flexGrow: 1, overflow: 'auto', bgcolor: '#F6FAFF', borderRadius: 4, position: 'relative' }}>
          <Box sx={{
            display: 'grid',
            gridTemplateColumns: `60px repeat(${doctors.length}, minmax(280px, 1fr))`,
            gridTemplateRows: `auto repeat(${TOTAL_SLOTS}, ${SLOT_HEIGHT}px)`,
            columnGap: '12px', rowGap: '0px', minWidth: 'max-content', p: 3
          }}>
            <Box sx={{ gridRow: 1, gridColumn: '1 / -1', position: 'sticky', top: '-24px', zIndex: 10, bgcolor: '#F6FAFF', mt: '-24px', pt: '24px', pb: '20px' }} />
            <Box sx={{ gridRow: 1, gridColumn: 1, position: 'sticky', top: '-24px', left: '-24px', zIndex: 12, bgcolor: '#F6FAFF', mt: '-24px', pt: '24px', pb: '20px', mb: '20px', ml: '-24px', pr: '24px' }} />

            {doctors.map((doc, index) => (
              <Paper key={doc.id} elevation={0}
                onClick={() => navigate('/doctor/' + doc.id)}
                sx={{
                  cursor: 'pointer',
                  gridRow: 1, gridColumn: index + 2, p: 2, borderRadius: '20px', mb: '20px',
                  border: '2px solid transparent', borderBottomColor: '#4F46E5',
                  display: 'flex', flexDirection: 'column', bgcolor: '#FFFFFF',
                  position: 'sticky', top: 0, zIndex: 11, boxShadow: '0px 4px 15px rgba(21, 28, 34, 0.04)'
                }}>
                <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
                  <Box>
                    <Typography variant="subtitle1" fontWeight={700} color="#151C22" sx={{ lineHeight: 1.2 }}>
                      {doc.name}
                    </Typography>
                    <Typography variant="caption" color="#8A94A6">
                      {doc.specialization}
                    </Typography>
                  </Box>

                  {/* НОВЕ: Іконка інфо з тултипом */}
                  <Tooltip
                    title={
                      <Box sx={{ p: 0.5 }}>
                        <Typography variant="caption" sx={{ fontWeight: 700, display: 'block', mb: 0.5 }}>
                          Інформація:
                        </Typography>
                        <Typography variant="caption">
                          Кабінет: <b>{doc.roomName}</b>
                        </Typography>
                        <Typography variant="caption" sx={{ display: 'block' }}>
                          Поверх: <b>{doc.roomFloor}</b>
                        </Typography>
                      </Box>
                    }
                    arrow
                    placement="top-end"
                    slotProps={{
                      tooltip: {
                        sx: {
                          bgcolor: '#151C22',
                          borderRadius: '12px',
                          p: 1.5,
                          '& .MuiTooltip-arrow': { color: '#151C22' }
                        }
                      }
                    }}
                  >
                    <IconButton size="small" sx={{ p: 0, color: '#8A94A6', '&:hover': { color: '#4F46E5' } }}>
                      <InfoOutlinedIcon sx={{ fontSize: 18 }} />
                    </IconButton>
                  </Tooltip>
                </Box>
              </Paper>
            ))}

            {timeLabels.map((timeObj, idx) => (
              <Box key={idx} sx={{
                gridColumn: 1, gridRow: timeObj.row, position: 'sticky', left: '-24px', zIndex: 9,
                bgcolor: '#F6FAFF', ml: '-24px', pl: '24px', display: 'flex', justifyContent: 'center'
              }}>
                <Box sx={{ transform: 'translateY(4px)' }}>
                  <Typography variant="caption" sx={{ color: '#8A94A6', fontWeight: 600 }}>{timeObj.time}</Typography>
                </Box>
              </Box>
            ))}

            {/* СТАТИЧНИЙ ФОН */}
            {doctors.map((doc, docIndex) => {
              // 1. Отримуємо всі записи поточного лікаря
              const docAppointments = appointments.filter(app => app.doctorId === doc.id);

              return timeLabels.map((timeObj, timeIndex) => {
                const isWorking = isWorkingHour(timeObj.time, doc.shifts);

                // 2. ЛОГІКА РОЗРАХУНКУ ІДЕАЛЬНОГО ЧАСУ ПОЧАТКУ
                let suggestedStartStr = timeObj.time;
                const [slotH, slotM] = timeObj.time.split(':').map(Number);
                const slotStartMins = slotH * 60 + slotM;
                const slotEndMins = slotStartMins + SLOT_MINUTES;

                // Шукаємо, чи закінчується якась процедура прямо всередині цього слота
                const appsEndingInSlot = docAppointments.filter(app => {
                  if (app.status === 'Скасовано') return false; // Ігноруємо скасовані
                  const endD = new Date(app.endTime);
                  const endMins = endD.getHours() * 60 + endD.getMinutes();
                  return endMins > slotStartMins && endMins < slotEndMins;
                });

                // Якщо така процедура є, беремо її час завершення як новий час початку
                if (appsEndingInSlot.length > 0) {
                  const latestApp = appsEndingInSlot.sort((a, b) => new Date(b.endTime) - new Date(a.endTime))[0];
                  const endD = new Date(latestApp.endTime);
                  const pad = (n) => (n < 10 ? '0' + n : n);
                  suggestedStartStr = `${pad(endD.getHours())}:${pad(endD.getMinutes())}`;
                }

                return (
                  <Box
                    key={`empty-${doc.id}-${timeIndex}`}
                    onClick={() => {
                      if (isWorking) {
                        setSelectedSlotData({
                          doctorId: doc.id,
                          date: currentDate.toLocaleDateString('uk-UA'),
                          // Використовуємо наш розумний час початку
                          startTime: suggestedStartStr,
                        });
                        setIsModalOpen(true);
                      }
                    }}
                    sx={{
                      gridColumn: docIndex + 2, gridRow: timeObj.row,
                      height: `${SLOT_HEIGHT - 8}px`, mt: '4px',
                      borderRadius: '16px', display: 'flex', alignItems: 'center', justifyContent: 'center', transition: 'all 0.2s', zIndex: 1,
                      ...(isWorking ? { border: '2px dashed rgba(21, 28, 34, 0.08)', color: '#d9dde3', cursor: 'pointer', '&:hover': { borderColor: '#C3C0FF', bgcolor: '#EDF4FC', color: '#4F46E5' } } : { bgcolor: 'rgba(21, 28, 34, 0.03)', border: 'none', color: 'transparent', pointerEvents: 'none' })
                    }}
                  >
                    {isWorking && <AddCircleOutlinedIcon />}
                  </Box>
                );
              });
            })}

            {doctors.map((doc, docIndex) => {
              const docAppointments = appointments.filter(app => app.doctorId === doc.id);
              return (
                <Box key={`wrapper-${doc.id}`} sx={{ gridColumn: docIndex + 2, gridRow: `2 / span ${TOTAL_SLOTS}`, position: 'relative', zIndex: 2, pointerEvents: 'none' }}>
                  {docAppointments.map((app) => {
                    const style = getCardStyle(app.status);
                    const formatTime = (dateStr) => new Date(dateStr).toLocaleTimeString('uk-UA', { hour: '2-digit', minute: '2-digit' });
                    const topPx = calculateTopOffset(app.startTime);
                    let heightPx = calculateHeight(app.startTime, app.endTime);
                    if (heightPx < 20) heightPx = 20;
                    const isCompact = heightPx <= 70;

                    return (
                      <Paper key={app.id} elevation={0} sx={{
                        position: 'absolute', top: `${topPx}px`, left: 0, right: 0, height: `${heightPx}px`,
                        pointerEvents: 'auto', bgcolor: style.bg, borderRadius: '16px', borderLeft: `4px solid ${style.border}`,
                        p: isCompact ? '6px 12px' : '12px 16px', display: 'flex', flexDirection: 'column', justifyContent: 'space-between',
                        boxShadow: '0 2px 8px rgba(0,0,0,0.02)', cursor: 'pointer', overflow: 'hidden', transition: 'all 0.25s cubic-bezier(0.4, 0, 0.2, 1)',
                        '&:hover': { filter: 'brightness(0.97)', height: isCompact ? '90px' : `${heightPx}px`, zIndex: 8, boxShadow: isCompact ? '0 12px 24px rgba(21, 28, 34, 0.15)' : '0 4px 12px rgba(0,0,0,0.02)' }
                      }}>
                        <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', mb: isCompact ? 0 : 1 }}>
                          <Box sx={{ opacity: style.isCancelled ? 0.6 : 1 }}>
                            <Typography variant="subtitle2" sx={{ fontWeight: 700, color: '#151C22', fontSize: isCompact ? '0.75rem' : '0.875rem', lineHeight: 1.2, mb: 0.5, textDecoration: style.isCancelled ? 'line-through' : 'none' }}>
                              {app.procedureName}
                            </Typography>
                            <Typography variant="caption" sx={{ color: '#464555', display: 'block', fontSize: isCompact ? '0.65rem' : '0.75rem', textDecoration: style.isCancelled ? 'line-through' : 'none' }}>
                              {app.patientName}
                            </Typography>
                          </Box>
                          <IconButton
                            size="small"
                            sx={{ color: style.text, p: 0, mt: -0.5 }}
                            onClick={(e) => handleOpenMenu(e, app)} // ДОДАНО
                          >
                            <MoreVertIcon fontSize="small" />
                          </IconButton>                        </Box>
                        <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end', mt: 'auto', pt: 1, opacity: style.isCancelled ? 0.6 : 1 }}>
                          <Typography variant="caption" sx={{ color: style.text, fontWeight: 700, display: 'flex', alignItems: 'center', gap: 0.5 }}>
                            {app.status === 'Виконано' && <CheckCircleOutlinedIcon fontSize="inherit" />}
                            {app.status}
                          </Typography>
                          <Typography variant="caption" sx={{ color: style.text, fontWeight: 600, opacity: 0.8, textDecoration: style.isCancelled ? 'line-through' : 'none' }}>
                            {formatTime(app.startTime)} - {formatTime(app.endTime)}
                          </Typography>
                        </Box>
                      </Paper>
                    );
                  })}
                </Box>
              );
            })}
          </Box>
        </Box>
        {/* Додаємо модальне вікно в кінець верстки */}
        <BookingModal
          open={isModalOpen}
          onClose={() => setIsModalOpen(false)}
          initialData={selectedSlotData}
          doctors={doctors}
        />
        <AppointmentMenu
          anchorEl={menuAnchor}
          open={Boolean(menuAnchor)}
          onClose={handleCloseMenu}
          appointment={selectedApp}
          onStart={handleStart}
          hasActiveAppointment={
            selectedApp ? activeDoctorIds.includes(selectedApp.doctorId) : false
          }
          onCancel={(id) => cancelAppointment(id)}
          onEdit={(app) => {
            setSelectedSlotData(app);
            setIsModalOpen(true);
            handleCloseMenu();
          }}
          onPayment={handlePayment}
        />
        <PaymentModal
          open={Boolean(paymentInvoice)}
          onClose={() => setPaymentInvoice(null)}
          invoice={paymentInvoice}
        />
        <AppointmentFilterModal
          anchorEl={filterAnchorEl}
          onClose={() => setFilterAnchorEl(null)}
          categories={categories}
          currentFilters={filters}
          onApply={(newFilters) => setFilters(newFilters)}
        />
      </Box>
    </LocalizationProvider>
  );
};

export default SchedulePage;