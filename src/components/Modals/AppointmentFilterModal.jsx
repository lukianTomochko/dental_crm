import React, { useState, useEffect } from 'react';
import {
  Popover, Box, Typography, IconButton, Button,
  Select, MenuItem, Grid, InputAdornment, Divider, Stack
} from '@mui/material';
import CloseIcon from '@mui/icons-material/Close';
import { TimePicker } from '@mui/x-date-pickers/TimePicker';
import CheckIcon from '@mui/icons-material/Check';
import AccessTimeIcon from '@mui/icons-material/AccessTime';
import KeyboardArrowDownIcon from '@mui/icons-material/KeyboardArrowDown';

// Псевдо-іконка для чекбоксу (коло)
const CustomCircle = ({ checked }) => (
  <Box sx={{
    width: 24, height: 24, borderRadius: '50%',
    display: 'flex', alignItems: 'center', justifyContent: 'center',
    border: checked ? 'none' : '2px solid #E2E8F0',
    bgcolor: checked ? '#3525CD' : 'transparent',
    flexShrink: 0
  }}>
    {checked && <CheckIcon sx={{ fontSize: 16, color: '#FFFFFF' }} />}
  </Box>
);

const ALL_STATUSES = ['Заплановано', 'Виконується', 'Виконано', 'Очікує оплати'];

const getStatusLabel = (status) => status === 'Виконується' ? 'Прийом триває' : status;

const AppointmentFilterModal = ({ anchorEl, onClose, currentFilters, onApply, categories = [] }) => {
  const open = Boolean(anchorEl);
  const [selectedStatuses, setSelectedStatuses] = useState([]);
  const [selectedCategory, setSelectedCategory] = useState('all');
  const [timeFrom, setTimeFrom] = useState(null);
  const [timeTo, setTimeTo] = useState(null);

  useEffect(() => {
    if (open && currentFilters) {
      setSelectedStatuses(currentFilters.statuses || []);
      setSelectedCategory(currentFilters.category || 'all');
      setTimeFrom(currentFilters.timeFrom || null);
      setTimeTo(currentFilters.timeTo || null);
    }
  }, [open, currentFilters]);

  const handleStatusToggle = (status) => {
    setSelectedStatuses(prev =>
      prev.includes(status) ? prev.filter(s => s !== status) : [...prev, status]
    );
  };

  const handleReset = () => {
    setSelectedStatuses([]);
    setSelectedCategory('all');
    setTimeFrom(null);
    setTimeTo(null);
  };

  const handleApply = () => {
    onApply({ statuses: selectedStatuses, category: selectedCategory, timeFrom, timeTo });
    onClose();
  };

  const activeFiltersCount = selectedStatuses.length;

  // === СТИЛІ ===
  const sectionLabelStyle = {
    fontSize: '0.8rem', fontWeight: 700, color: '#464555',
    textTransform: 'uppercase', mb: 2, display: 'block', letterSpacing: '0.5px',
    fontFamily: 'Manrope'
  };

  const pillStyle = (isActive) => ({
    display: 'flex', alignItems: 'center', gap: 1.5, px: 2, py: 2, borderRadius: '24px',
    cursor: 'pointer', transition: 'all 0.2s ease', fontWeight: 600, fontSize: '0.95rem',
    bgcolor: isActive ? '#EDF2FF' : '#FFFFFF',
    color: '#151C22',
    border: isActive ? '1.5px solid #3525CD' : '1.5px solid #F1F5F9',
    '&:hover': { bgcolor: isActive ? '#E0E7FF' : '#F8FAFC' }
  });

  const inputBgStyle = {
    bgcolor: '#F1F5F9', borderRadius: '18px',
    '& .MuiOutlinedInput-notchedOutline': { border: 'none' },
    '& .MuiSelect-select': { py: 1.8, px: 2.5, fontWeight: 500, fontSize: '1rem', color: '#151C22' }
  };

  const timeInputStyle = {
    ...inputBgStyle,
    '& .MuiInputBase-input': { py: 1.8, px: 2.5, fontWeight: 500 },
  };

  return (
    <Popover
      open={open} anchorEl={anchorEl} onClose={onClose}
      anchorOrigin={{ vertical: 'bottom', horizontal: 'right' }}
      transformOrigin={{ vertical: 'top', horizontal: 'right' }}
      slotProps={{
        paper: {
          sx: {
            borderRadius: '40px', width: '460px', mt: 1, overflow: 'hidden',
            boxShadow: '0px 20px 80px rgba(21, 28, 34, 0.12)', border: '1px solid #F1F5F9'
          }
        }
      }}
    >
      {/* HEADER */}
      <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', px: 4, py: 3, borderBottom: '1px solid #F8FAFC' }}>
        <Typography variant="h5" sx={{ fontWeight: 800, color: '#151C22', fontFamily: 'Manrope', fontSize: '1.4rem' }}>
          Фільтрація записів
        </Typography>
        <IconButton onClick={onClose} sx={{ bgcolor: '#F1F5F9', width: 44, height: 44, '&:hover': { bgcolor: '#E2E8F0' } }}>
          <CloseIcon sx={{ color: '#464555', fontSize: 20 }} />
        </IconButton>
      </Box>

      {/* BODY */}
      <Box sx={{ p: 4 }}>
        {/* STATUS SECTION */}
        <Box sx={{ mb: 4.5 }}>
          <Typography sx={sectionLabelStyle}>Статус прийому</Typography>
          <Grid container spacing={2}>
            {ALL_STATUSES.map(status => {
              const isActive = selectedStatuses.includes(status);
              return (
                <Grid sx={{ width: '189px' }} xs={6} key={status}>
                  <Box onClick={() => handleStatusToggle(status)} sx={pillStyle(isActive)}>
                    <CustomCircle checked={isActive} />
                    {getStatusLabel(status)}
                  </Box>
                </Grid>
              );
            })}
          </Grid>
        </Box>

        {/* CATEGORY SECTION */}
        <Box sx={{ mb: 4.5 }}>
          <Typography sx={sectionLabelStyle}>Категорія послуг</Typography>
          <Select
            fullWidth value={selectedCategory}
            onChange={(e) => setSelectedCategory(e.target.value)}
            IconComponent={KeyboardArrowDownIcon}
            sx={inputBgStyle}
          >
            <MenuItem value="all">Всі категорії</MenuItem>
            {categories.map(c => <MenuItem key={c.id} value={c.id}>{c.name}</MenuItem>)}
          </Select>
        </Box>

        {/* TIME SECTION */}
        <Box sx={{ mb: 4.5 }}>
          <Typography sx={sectionLabelStyle}>Час прийому</Typography>
          <Stack direction="row" spacing={2} alignItems="center">
            <Box sx={{ flex: 1, width: '150px' }}>
              <Typography variant="caption" sx={{ color: '#8A94A6', mb: 0.8, display: 'block', fontWeight: 600 }}>З:</Typography>
              <TimePicker
                value={timeFrom} onChange={setTimeFrom} ampm={false}
                slotProps={{
                  textField: {
                    fullWidth: true, sx: timeInputStyle, placeholder: '09:00',
                    InputProps: { endAdornment: <InputAdornment position="end"><AccessTimeIcon sx={{ color: '#151C22', fontSize: 20 }} /></InputAdornment> }
                  }
                }}
              />
            </Box>
            <Box sx={{ flex: 1, width: '150px' }}>
              <Typography variant="caption" sx={{ color: '#8A94A6', mb: 0.8, display: 'block', fontWeight: 600 }}>До:</Typography>
              <TimePicker
                value={timeTo} onChange={setTimeTo} ampm={false}
                slotProps={{
                  textField: {
                    fullWidth: true, sx: timeInputStyle, placeholder: '18:00',
                    InputProps: { endAdornment: <InputAdornment position="end"><AccessTimeIcon sx={{ color: '#151C22', fontSize: 20 }} /></InputAdornment> }
                  }
                }}
              />
            </Box>
          </Stack>
        </Box>
      </Box>

      {/* FOOTER */}
      <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', px: 4, py: 3.5, bgcolor: '#FFFFFF', borderTop: '1px solid #F8FAFC' }}>
        <Button
          variant="outlined" onClick={handleReset}
          sx={{
            color: '#464555', fontWeight: 700, textTransform: 'none', px: 4, py: 1.8, borderRadius: '24px',
            borderColor: '#E2E8F0', border: '1.5px solid #E2E8F0',
            '&:hover': { border: '1.5px solid #CBD5E1', bgcolor: 'transparent', color: '#151C22' }
          }}
        >
          Скинути фільтри
        </Button>
        <Button
          variant="contained" onClick={handleApply}
          sx={{
            borderRadius: '24px', py: 1.8, px: 5, bgcolor: '#3525CD', fontWeight: 700,
            textTransform: 'none', fontSize: '1.05rem', boxShadow: '0px 10px 30px rgba(53, 37, 205, 0.2)',
            '&:hover': { bgcolor: '#2b1eb3' }
          }}
        >
          Застосувати {activeFiltersCount > 0 && `(${activeFiltersCount})`}
        </Button>
      </Box>
    </Popover>
  );
};

export default AppointmentFilterModal;