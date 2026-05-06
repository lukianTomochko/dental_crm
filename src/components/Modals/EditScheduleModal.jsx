import React, { useState, useEffect } from 'react';
import { Dialog, Box, Typography, IconButton, Button, Select, MenuItem, Switch, Grid, Stack } from '@mui/material';
import CloseIcon from '@mui/icons-material/Close';
import DeleteOutlinedIcon from '@mui/icons-material/DeleteOutlined';
import CheckCircleOutlinedIcon from '@mui/icons-material/CheckCircleOutlined';
import AddIcon from '@mui/icons-material/Add';
import ErrorOutlinedIcon from '@mui/icons-material/ErrorOutlined';

const DAYS = [
  { short: 'ПН', full: 'Понеділок' }, { short: 'ВТ', full: 'Вівторок' },
  { short: 'СР', full: 'Середа' }, { short: 'ЧТ', full: 'Четвер' },
  { short: 'ПТ', full: "П'ятниця" }, { short: 'СБ', full: 'Субота' },
  { short: 'НД', full: 'Неділя' }
];

const EditScheduleModal = ({ open, onClose, initialSchedule, initialRoomId, doctorName, rooms, onSave, isSaving, errorMsg }) => {
  const [activeDayIndex, setActiveDayIndex] = useState(0);
  const [selectedRoom, setSelectedRoom] = useState('');
  const [scheduleData, setScheduleData] = useState({});

  // Ініціалізація даних при відкритті
  useEffect(() => {
    if (open) {
      setSelectedRoom(initialRoomId || (rooms.length > 0 ? rooms[0].RoomID : ''));
      const newSchedule = {};
      DAYS.forEach(d => {
        const dayData = initialSchedule?.find(s => s.day === d.full);
        if (dayData && dayData.shifts?.length > 0) {
          // ТЕПЕР МИ БЕРЕМО РЯДКИ НАПРЯМУ
          newSchedule[d.full] = {
            isWorking: true,
            shifts: dayData.shifts.map(sh => ({ start: sh.startTime, end: sh.endTime }))
          };
        } else {
          newSchedule[d.full] = { isWorking: false, shifts: [{ start: "09:00", end: "18:00" }] };
        }
      });
      setScheduleData(newSchedule);
      setActiveDayIndex(0);
    }
  }, [open, initialSchedule, initialRoomId, rooms]);

  const currentDayName = DAYS[activeDayIndex].full;
  const currentDayData = scheduleData[currentDayName] || { isWorking: false, shifts: [] };

  const handleToggleWorkDay = (e) => {
    setScheduleData({ ...scheduleData, [currentDayName]: { ...currentDayData, isWorking: e.target.checked } });
  };

  const handleShiftChange = (index, field, value) => {
    const newShifts = [...currentDayData.shifts];
    newShifts[index][field] = value;
    setScheduleData({ ...scheduleData, [currentDayName]: { ...currentDayData, shifts: newShifts } });
  };

  const handleAddShift = () => {
    setScheduleData({ ...scheduleData, [currentDayName]: { ...currentDayData, shifts: [...currentDayData.shifts, { start: "14:00", end: "18:00" }] } });
  };

  const handleRemoveShift = (index) => {
    const newShifts = currentDayData.shifts.filter((_, i) => i !== index);
    if (newShifts.length === 0) {
      setScheduleData({ ...scheduleData, [currentDayName]: { isWorking: false, shifts: [{ start: "09:00", end: "18:00" }] } });
    } else {
      setScheduleData({ ...scheduleData, [currentDayName]: { ...currentDayData, shifts: newShifts } });
    }
  };

  const handleSaveClick = () => {
    const payloadSchedule = [];
    Object.keys(scheduleData).forEach(dayName => {
      if (scheduleData[dayName].isWorking) {
        payloadSchedule.push({ day: dayName, shifts: scheduleData[dayName].shifts });
      }
    });
    onSave({ roomId: selectedRoom ? Number(selectedRoom) : null, schedule: payloadSchedule });
  };

  return (
    <Dialog
      open={open} onClose={onClose} maxWidth="sm" fullWidth
      PaperProps={{ sx: { borderRadius: '48px', overflow: 'hidden' } }}
    >
      <Box sx={{ p: 4, pb: 2 }}>
        {/* HEADER */}
        <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', mb: 3 }}>
          <Box>
            <Typography variant="h5" sx={{ fontWeight: 800, color: '#151C22', fontFamily: 'Manrope', mb: 0.5 }}>
              Редагування графіка
            </Typography>
            <Typography variant="body2" sx={{ color: '#8A94A6', fontWeight: 600 }}>{doctorName}</Typography>
          </Box>
          <IconButton onClick={onClose} sx={{ bgcolor: '#F1F5F9', '&:hover': { bgcolor: '#E2E8F0' } }}>
            <CloseIcon sx={{ color: '#464555', fontSize: 20 }} />
          </IconButton>
        </Box>

        {/* DAYS TAB BAR */}
        <Stack direction="row" spacing={1.5} sx={{ mb: 4 }}>
          {DAYS.map((d, i) => (
            <Box
              key={d.short}
              onClick={() => setActiveDayIndex(i)}
              sx={{
                width: 52, height: 52, borderRadius: '50%', display: 'flex', alignItems: 'center', justifyContent: 'center',
                cursor: 'pointer', fontWeight: 700, fontSize: '0.95rem', transition: 'all 0.2s',
                bgcolor: activeDayIndex === i ? '#3525CD' : '#F1F5F9',
                color: activeDayIndex === i ? '#FFF' : '#464555',
                '&:hover': { bgcolor: activeDayIndex === i ? '#3525CD' : '#E2E8F0' }
              }}
            >
              {d.short}
            </Box>
          ))}
        </Stack>

        {/* ROOM & STATUS ROW */}
        <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 4 }}>
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
            <Switch checked={currentDayData.isWorking} onChange={handleToggleWorkDay} color="success" />
            <Typography sx={{ fontWeight: 700, color: '#151C22', fontSize: '1.05rem' }}>Робочий день</Typography>
          </Box>

          <Select
            size="small" value={selectedRoom} onChange={(e) => setSelectedRoom(e.target.value)}
            sx={{
              bgcolor: '#F1F5F9', borderRadius: '12px', '& fieldset': { border: 'none' },
              fontWeight: 700, minWidth: 260, color: '#151C22'
            }}
          >
            {rooms.map(r => <MenuItem key={r.RoomID} value={r.RoomID}>Кабінет №{r.RoomNumber}</MenuItem>)}
          </Select>
        </Box>

        {/* SHIFT LIST */}
        {currentDayData.isWorking && (
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2.5, mb: 2 }}>
            {currentDayData.shifts.map((shift, idx) => (
              <Box key={idx} sx={{
                p: 3, bgcolor: '#FFFFFF', border: '1.5px solid #F1F5F9', borderRadius: '32px',
                display: 'flex', flexDirection: 'column', gap: 2, position: 'relative',
                transition: 'border-color 0.2s', '&:hover': { borderColor: '#E2E8F0' }
              }}>
                <Box sx={{ display: 'flex', alignItems: 'center', gap: 4 }}>
                  <Box sx={{ flex: 1 }}>
                    <Typography variant="caption" sx={{ color: '#8A94A6', fontWeight: 600, mb: 1, display: 'block' }}>з</Typography>
                    <Box sx={{ bgcolor: '#F1F5F9', borderRadius: '12px', px: 2, py: 1.5 }}>
                      <input
                        type="time" value={shift.start} onChange={(e) => handleShiftChange(idx, 'start', e.target.value)}
                        style={{ border: 'none', background: 'transparent', fontSize: '1.1rem', fontWeight: 800, width: '100%', outline: 'none', fontFamily: 'Manrope' }}
                      />
                    </Box>
                  </Box>
                  <Box sx={{ flex: 1 }}>
                    <Typography variant="caption" sx={{ color: '#8A94A6', fontWeight: 600, mb: 1, display: 'block' }}>до</Typography>
                    <Box sx={{ bgcolor: '#F1F5F9', borderRadius: '12px', px: 2, py: 1.5 }}>
                      <input
                        type="time" value={shift.end} onChange={(e) => handleShiftChange(idx, 'end', e.target.value)}
                        style={{ border: 'none', background: 'transparent', fontSize: '1.1rem', fontWeight: 800, width: '100%', outline: 'none', fontFamily: 'Manrope' }}
                      />
                    </Box>
                  </Box>

                  <Stack direction="row" spacing={1.5} sx={{ pt: 3 }}>
                    <IconButton size="small" sx={{ color: '#1A9E47' }}><CheckCircleOutlinedIcon /></IconButton>
                    <IconButton size="small" onClick={() => handleRemoveShift(idx)} sx={{ color: '#8A94A6', '&:hover': { color: '#E11D48' } }}><DeleteOutlinedIcon /></IconButton>
                  </Stack>
                </Box>

                {errorMsg && idx === currentDayData.shifts.length - 1 && (
                  <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5, color: '#E11D48' }}>
                    <ErrorOutlinedIcon sx={{ fontSize: 18 }} />
                    <Typography variant="body2" sx={{ fontWeight: 600 }}>{errorMsg}</Typography>
                  </Box>
                )}
              </Box>
            ))}

            <Button
              startIcon={<AddIcon />} onClick={handleAddShift}
              sx={{
                alignSelf: 'flex-start', color: '#3525CD', fontWeight: 800,
                textTransform: 'none', fontSize: '1rem', py: 1, px: 0,
                '&:hover': { bgcolor: 'transparent', textDecoration: 'underline' }
              }}
            >
              Додати ще одну зміну
            </Button>
          </Box>
        )}
      </Box>

      {/* FOOTER */}
      <Box sx={{ bgcolor: '#F1F5F9', px: 4, py: 4, display: 'flex', justifyContent: 'flex-end', gap: 2 }}>
        <Button
          variant="outlined" onClick={onClose}
          sx={{
            color: '#464555', fontWeight: 700, textTransform: 'none', px: 4, borderRadius: '24px',
            borderColor: '#E2E8F0', bgcolor: 'transparent', '&:hover': { borderColor: '#CBD5E1', bgcolor: '#FFFFFF' }
          }}
        >
          Скасувати
        </Button>
        <Button
          variant="contained" onClick={handleSaveClick} disabled={isSaving || !selectedRoom}
          sx={{
            bgcolor: '#3525CD', fontWeight: 700, textTransform: 'none', px: 5, py: 1.8,
            borderRadius: '24px', boxShadow: '0px 8px 30px rgba(53, 37, 205, 0.25)',
            '&:hover': { bgcolor: '#2b1eb3' },
            '&.Mui-disabled': { bgcolor: '#8A94A6', color: '#FFF' }
          }}
        >
          {isSaving ? 'Збереження...' : 'Зберегти'}
        </Button>
      </Box>
    </Dialog>
  );
};

export default EditScheduleModal;