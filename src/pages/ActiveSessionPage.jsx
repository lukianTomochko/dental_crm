import React, { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import {
  Box, Typography, Button, TextField, IconButton, CircularProgress,
  Autocomplete, Divider, Paper
} from '@mui/material';
import CheckCircleIcon from '@mui/icons-material/CheckCircle';
import CancelIcon from '@mui/icons-material/Cancel';
import AddIcon from '@mui/icons-material/Add';
import RemoveIcon from '@mui/icons-material/Remove';
import DeleteOutlinedIcon from '@mui/icons-material/DeleteOutlined';
import CheckCircleOutlinedIcon from '@mui/icons-material/CheckCircleOutlined';
import HighlightOffIcon from '@mui/icons-material/HighlightOff';

import { useGetSessionDataQuery, useCompleteSessionMutation } from '../features/api/apiSlice';

const ActiveSessionPage = () => {
  const { bookingId } = useParams();
  const navigate = useNavigate();

  // Завантаження даних
  const { data: sessionData, isLoading } = useGetSessionDataQuery(bookingId);
  const [completeSession, { isLoading: isCompleting }] = useCompleteSessionMutation();

  // === СТАНИ ФОРМИ ===
  const [description, setDescription] = useState('');
  const [recommendations, setRecommendations] = useState('');

  // Статуси процедур: об'єкт типу { [bookingId]: 'completed' | 'cancelled' }
  const [procedureStatuses, setProcedureStatuses] = useState({});

  // Використані матеріали: масив об'єктів { stockId, name, quantity, maxAvailable }
  const [usedMaterials, setUsedMaterials] = useState([]);
  const [materialInputValue, setMaterialInputValue] = useState('');

  // Ініціалізація активної процедури як "Виконана" за замовчуванням
  useEffect(() => {
    if (sessionData?.timeline) {
      const initialStatuses = {};

      sessionData.timeline.forEach(proc => {
        // Якщо процедура вже має статус "Скасовано" в базі (ID = 3)
        if (proc.statusId === 3) {
          initialStatuses[proc.id] = 'cancelled';
        }
        // Якщо процедура має статус "Очікує оплати" / "Виконано" (Впиши свій ID замість 4)
        else if (proc.statusId === 4) {
          initialStatuses[proc.id] = 'completed';
        }
        // Якщо це поточна процедура, яку лікар щойно почав (ще немає фінального статусу)
        else if (proc.isActive) {
          initialStatuses[proc.id] = 'completed'; // Ставимо галочку авансом для зручності
        }
      });

      setProcedureStatuses(initialStatuses);
    }
  }, [sessionData]);

  // === ОБРОБНИКИ ДЛЯ ПРОЦЕДУР ===
  const handleToggleProcedure = (id, status) => {
    setProcedureStatuses(prev => ({
      ...prev,
      [id]: prev[id] === status ? null : status // Якщо клікають повторно - знімаємо статус
    }));
  };

  // === ОБРОБНИКИ ДЛЯ МАТЕРІАЛІВ ===
  const handleAddMaterial = (event, newValue) => {
    if (newValue) {
      // Перевіряємо, чи вже доданий
      const alreadyExists = usedMaterials.find(m => m.stockId === newValue.stockId);
      if (!alreadyExists) {
        setUsedMaterials([...usedMaterials, {
          stockId: newValue.stockId,
          name: newValue.name,
          category: newValue.category,
          quantity: 1,
          maxAvailable: newValue.available
        }]);
      }
      setMaterialInputValue(''); // Очищуємо поле
    }
  };

  const handleUpdateMaterialQty = (stockId, delta) => {
    setUsedMaterials(prev => prev.map(m => {
      if (m.stockId === stockId) {
        const newQty = m.quantity + delta;
        if (newQty >= 1 && newQty <= m.maxAvailable) {
          return { ...m, quantity: newQty };
        }
      }
      return m;
    }));
  };

  const handleRemoveMaterial = (stockId) => {
    setUsedMaterials(prev => prev.filter(m => m.stockId !== stockId));
  };

  // === ЗБЕРЕЖЕННЯ ===
  const handleComplete = async () => {
    if (!sessionData) return;

    // Розділяємо ID процедур по масивах
    const completedBookingIds = Object.entries(procedureStatuses)
      .filter(([_, status]) => status === 'completed')
      .map(([id]) => Number(id));

    const cancelledBookingIds = Object.entries(procedureStatuses)
      .filter(([_, status]) => status === 'cancelled')
      .map(([id]) => Number(id));

    const materialsPayload = usedMaterials.map(m => ({
      stockId: m.stockId,
      quantity: m.quantity
    }));

    const payload = {
      description,
      recommendations,
      completedBookingIds,
      cancelledBookingIds,
      materials: materialsPayload
    };

    try {
      await completeSession({ appointmentId: sessionData.appointmentId, data: payload }).unwrap();
      navigate(-1); // Повертаємось на попередню сторінку (профіль лікаря)
    } catch (err) {
      console.error("Помилка завершення прийому:", err);
      alert("Помилка при збереженні. Перевірте консоль.");
    }
  };

  if (isLoading) {
    return <Box sx={{ display: 'flex', justifyContent: 'center', mt: 10 }}><CircularProgress /></Box>;
  }

  if (!sessionData) {
    return <Typography sx={{ p: 4 }}>Дані прийому не знайдено.</Typography>;
  }

  const formatTime = (isoString) => {
    if (!isoString) return '';
    const d = new Date(isoString);
    return `${d.getUTCHours().toString().padStart(2, '0')}:${d.getUTCMinutes().toString().padStart(2, '0')}`;
  };

  return (
    <Box sx={{ maxWidth: '1200px', mx: 'auto', p: 4 }}>

      {/* ХЕДЕР */}
      <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 4, bgcolor: '#FFF', p: 3, borderRadius: '24px', boxShadow: '0px 4px 20px rgba(21, 28, 34, 0.05)' }}>
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 3 }}>
          <Box sx={{ width: '6px', height: '48px', bgcolor: '#3525CD', borderRadius: '4px' }} />
          <Box>
            <Typography variant="h5" sx={{ fontWeight: 800, color: '#151C22' }}>
              {sessionData.patient?.name}
            </Typography>
            <Typography variant="body2" sx={{ color: '#8A94A6', fontWeight: 600 }}>
              {sessionData.patient?.age ? `${sessionData.patient.age} років` : 'Вік не вказано'}
            </Typography>
          </Box>
        </Box>

        <Box sx={{ display: 'flex', alignItems: 'center', gap: 4 }}>
          <Box sx={{ textAlign: 'center' }}>
            <Typography sx={{ color: '#10B981', fontWeight: 800, fontSize: '0.9rem', display: 'flex', alignItems: 'center', gap: 1 }}>
              <span style={{ width: 8, height: 8, borderRadius: '50%', backgroundColor: '#10B981' }}></span> Прийом триває
            </Typography>
            <Typography variant="caption" sx={{ color: '#8A94A6', fontWeight: 600 }}>
              з {formatTime(sessionData.startTime)}
            </Typography>
          </Box>
          <Button
            variant="contained"
            onClick={handleComplete}
            disabled={isCompleting}
            sx={{ bgcolor: '#3525CD', borderRadius: '16px', py: 1.5, px: 4, textTransform: 'none', fontWeight: 700, boxShadow: '0px 8px 20px rgba(53, 37, 205, 0.25)', '&:hover': { bgcolor: '#2b1eb3' } }}
          >
            {isCompleting ? 'Збереження...' : 'Завершити прийом'}
          </Button>
        </Box>
      </Box>

      {/* ОСНОВНИЙ КОНТЕНТ */}
      <Box sx={{ display: 'flex', gap: 4, flexDirection: { xs: 'column', md: 'row' } }}>

        {/* ЛІВА КОЛОНКА (Таймлайн) */}
        <Box sx={{ flex: '0 0 350px' }}>
          <Typography variant="h6" sx={{ fontWeight: 800, color: '#151C22', mb: 3 }}>Заплановані процедури</Typography>

          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2, position: 'relative' }}>
            {/* Вертикальна лінія таймлайну */}
            <Box sx={{ position: 'absolute', left: '16px', top: '24px', bottom: '24px', width: '2px', bgcolor: '#E2E8F0', zIndex: 0 }} />

            {sessionData.timeline.map((proc, index) => (
              <Box key={proc.id} sx={{ display: 'flex', gap: 2, position: 'relative', zIndex: 1 }}>
                <Box sx={{ width: '34px', height: '34px', borderRadius: '50%', bgcolor: proc.isActive ? '#3525CD' : '#F8FAFC', border: `2px solid ${proc.isActive ? '#3525CD' : '#E2E8F0'}`, display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                  <Typography sx={{ color: proc.isActive ? '#FFF' : '#8A94A6', fontWeight: 700, fontSize: '0.9rem' }}>{index + 1}</Typography>
                </Box>

                <Paper elevation={0} sx={{ flexGrow: 1, p: 2, borderRadius: '16px', border: '1px solid', borderColor: proc.isActive ? '#3525CD' : '#E2E8F0', bgcolor: proc.isActive ? '#F8FAFC' : '#FFF' }}>
                  <Typography variant="caption" sx={{ color: '#3525CD', fontWeight: 800 }}>{proc.timeRange}</Typography>
                  <Typography sx={{ fontWeight: 700, color: '#151C22', my: 0.5, lineHeight: 1.2 }}>{proc.name}</Typography>
                  <Typography variant="caption" sx={{ color: '#8A94A6', fontWeight: 600 }}>{proc.doctorName}</Typography>

                  {/* Інтерактивні кнопки статусу */}
                  <Box sx={{ display: 'flex', gap: 1, mt: 1.5 }}>
                    <IconButton
                      size="small"
                      onClick={() => handleToggleProcedure(proc.id, 'completed')}
                      sx={{
                        bgcolor: procedureStatuses[proc.id] === 'completed' ? 'rgba(16, 185, 129, 0.1)' : 'transparent',
                        color: procedureStatuses[proc.id] === 'completed' ? '#10B981' : '#CBD5E1',
                        border: '1px solid', borderColor: procedureStatuses[proc.id] === 'completed' ? '#10B981' : '#E2E8F0',
                        '&:hover': { bgcolor: 'rgba(16, 185, 129, 0.2)' }
                      }}
                    >
                      <CheckCircleIcon fontSize="small" />
                    </IconButton>
                    <IconButton
                      size="small"
                      onClick={() => handleToggleProcedure(proc.id, 'cancelled')}
                      sx={{
                        bgcolor: procedureStatuses[proc.id] === 'cancelled' ? 'rgba(239, 68, 68, 0.1)' : 'transparent',
                        color: procedureStatuses[proc.id] === 'cancelled' ? '#EF4444' : '#CBD5E1',
                        border: '1px solid', borderColor: procedureStatuses[proc.id] === 'cancelled' ? '#EF4444' : '#E2E8F0',
                        '&:hover': { bgcolor: 'rgba(239, 68, 68, 0.2)' }
                      }}
                    >
                      <CancelIcon fontSize="small" />
                    </IconButton>
                  </Box>
                </Paper>
              </Box>
            ))}
          </Box>
        </Box>

        {/* ПРАВА КОЛОНКА (Протокол та Матеріали) */}
        <Box sx={{ flexGrow: 1, display: 'flex', flexDirection: 'column', gap: 4 }}>

          {/* Медичний протокол */}
          <Box sx={{ bgcolor: '#FFF', p: 3, borderRadius: '24px', boxShadow: '0px 4px 20px rgba(21, 28, 34, 0.03)', border: '1px solid #F1F5F9' }}>
            <Typography variant="h6" sx={{ fontWeight: 800, color: '#151C22', mb: 3 }}>Медичний протокол</Typography>

            <Typography variant="body2" sx={{ fontWeight: 700, color: '#464555', mb: 1 }}>Скарги та об'єктивні дані</Typography>
            <TextField
              fullWidth multiline rows={4}
              value={description} onChange={(e) => setDescription(e.target.value)}
              placeholder="Опишіть скарги пацієнта та результати візуального огляду..."
              sx={{ mb: 3, bgcolor: '#F8FAFC', borderRadius: '16px', '& fieldset': { borderColor: '#E2E8F0' } }}
            />

            <Typography variant="body2" sx={{ fontWeight: 700, color: '#464555', mb: 1 }}>Висновок лікаря та рекомендації</Typography>
            <TextField
              fullWidth multiline rows={4}
              value={recommendations} onChange={(e) => setRecommendations(e.target.value)}
              placeholder="Впишіть діагноз, проведені маніпуляції та рекомендації для пацієнта..."
              sx={{ bgcolor: '#F8FAFC', borderRadius: '16px', '& fieldset': { borderColor: '#E2E8F0' } }}
            />
          </Box>

          {/* Списання матеріалів */}
          <Box sx={{ bgcolor: '#FFF', p: 3, borderRadius: '24px', boxShadow: '0px 4px 20px rgba(21, 28, 34, 0.03)', border: '1px solid #F1F5F9' }}>
            <Typography variant="h6" sx={{ fontWeight: 800, color: '#151C22', mb: 3 }}>Списання матеріалів</Typography>

            <Autocomplete
              options={sessionData.materials}
              getOptionLabel={(option) => `${option.name} (Залишок: ${option.available})`}
              inputValue={materialInputValue}
              onInputChange={(event, newInputValue) => setMaterialInputValue(newInputValue)}
              onChange={handleAddMaterial}
              renderInput={(params) => (
                <TextField {...params} placeholder="Пошук та додавання матеріалу..." sx={{ mb: 3, bgcolor: '#F8FAFC', borderRadius: '16px', '& fieldset': { borderColor: '#E2E8F0' } }} />
              )}
              noOptionsText="Матеріал не знайдено або немає в наявності"
            />

            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1.5 }}>
              {usedMaterials.length === 0 ? (
                <Typography sx={{ color: '#8A94A6', textAlign: 'center', py: 2, fontWeight: 600 }}>Додайте використані матеріали зі списку вище</Typography>
              ) : (
                usedMaterials.map(mat => (
                  <Box key={mat.stockId} sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', p: 2, border: '1px solid #E2E8F0', borderRadius: '16px' }}>
                    <Box>
                      <Typography sx={{ fontWeight: 700, color: '#151C22' }}>{mat.name}</Typography>
                      <Typography variant="caption" sx={{ color: '#8A94A6', fontWeight: 600 }}>{mat.category} (Макс: {mat.maxAvailable})</Typography>
                    </Box>
                    <Box sx={{ display: 'flex', alignItems: 'center', gap: 2 }}>
                      <Box sx={{ display: 'flex', alignItems: 'center', bgcolor: '#F8FAFC', borderRadius: '12px', border: '1px solid #E2E8F0' }}>
                        <IconButton size="small" onClick={() => handleUpdateMaterialQty(mat.stockId, -1)} disabled={mat.quantity <= 1}><RemoveIcon fontSize="small" /></IconButton>
                        <Typography sx={{ fontWeight: 800, px: 2, minWidth: '40px', textAlign: 'center' }}>{mat.quantity}</Typography>
                        <IconButton size="small" onClick={() => handleUpdateMaterialQty(mat.stockId, 1)} disabled={mat.quantity >= mat.maxAvailable}><AddIcon fontSize="small" /></IconButton>
                      </Box>
                      <IconButton onClick={() => handleRemoveMaterial(mat.stockId)} sx={{ color: '#8A94A6', '&:hover': { color: '#EF4444' } }}>
                        <DeleteOutlinedIcon />
                      </IconButton>
                    </Box>
                  </Box>
                ))
              )}
            </Box>
          </Box>

        </Box>
      </Box>
    </Box>
  );
};

export default ActiveSessionPage;