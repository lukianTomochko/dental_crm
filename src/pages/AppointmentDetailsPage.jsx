import React from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { Box, Typography, CircularProgress, Paper } from '@mui/material';
import CheckCircleIcon from '@mui/icons-material/CheckCircle';
import HighlightOffIcon from '@mui/icons-material/HighlightOff';
import ScienceIcon from '@mui/icons-material/Science';
import MedicalServicesIcon from '@mui/icons-material/MedicalServices';

import { useGetAppointmentDetailsQuery } from '../features/api/apiSlice';

const AppointmentDetailsPage = () => {
  const { bookingId } = useParams();
  const navigate = useNavigate();

  // Завантаження даних
  const { data: details, isLoading } = useGetAppointmentDetailsQuery(bookingId);

  if (isLoading) {
    return <Box sx={{ display: 'flex', justifyContent: 'center', mt: 10 }}><CircularProgress /></Box>;
  }

  if (!details) {
    return <Typography sx={{ p: 4 }}>Дані прийому не знайдено.</Typography>;
  }

  const formatTime = (isoString) => {
    if (!isoString) return '';
    const d = new Date(isoString);
    return `${d.getUTCHours().toString().padStart(2, '0')}:${d.getUTCMinutes().toString().padStart(2, '0')}`;
  };

  const isCancelled = details.mainStatus === 'Скасовано';
  const statusColor = isCancelled ? '#EF4444' : '#3525CD';
  const statusBg = isCancelled ? 'rgba(239, 68, 68, 0.1)' : '#EBF0FF';

  return (
    <Box sx={{ maxWidth: '1200px', mx: 'auto', p: 4 }}>

      {/* ХЕДЕР */}
      <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 4, bgcolor: '#FFF', p: 3, borderRadius: '24px', boxShadow: '0px 4px 20px rgba(21, 28, 34, 0.05)' }}>
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 3 }}>
          <Box sx={{ width: '48px', height: '48px', bgcolor: '#0D9488', borderRadius: '50%', display: 'flex', alignItems: 'center', justifyContent: 'center', overflow: 'hidden' }}>
            {/* Аватарка пацієнта (можна замінити на реальне фото, якщо є) */}
            <Typography variant="h5" sx={{ color: '#FFF', fontWeight: 800 }}>{details.patient?.name?.charAt(0)}</Typography>
          </Box>
          <Box>
            <Typography variant="h5" sx={{ fontWeight: 800, color: '#151C22' }}>
              Пацієнт: {details.patient?.name}
            </Typography>
            <Typography variant="body2" sx={{ color: '#8A94A6', fontWeight: 600 }}>
              Вік: {details.patient?.age ? `${details.patient.age} років` : 'Не вказано'}
            </Typography>
          </Box>
        </Box>

        <Box sx={{ display: 'flex', alignItems: 'center', gap: 4 }}>
          {/* Статус */}
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, bgcolor: statusBg, px: 2, py: 0.5, borderRadius: '16px' }}>
            <Box sx={{ width: 6, height: 6, borderRadius: '50%', bgcolor: statusColor }} />
            <Typography sx={{ color: statusColor, fontWeight: 800, fontSize: '0.85rem' }}>
              {isCancelled ? 'Скасовано' : 'Завершено'}
            </Typography>
          </Box>

          <Box sx={{ display: 'flex', gap: 3 }}>
            <Box>
              <Typography variant="caption" sx={{ color: '#8A94A6', fontWeight: 700, display: 'block' }}>Час початку:</Typography>
              <Typography sx={{ color: '#151C22', fontWeight: 800 }}>{formatTime(details.startTime)}</Typography>
            </Box>
            <Box>
              <Typography variant="caption" sx={{ color: '#8A94A6', fontWeight: 700, display: 'block' }}>Час завершення:</Typography>
              <Typography sx={{ color: '#151C22', fontWeight: 800 }}>{formatTime(details.endTime)}</Typography>
            </Box>
          </Box>
        </Box>
      </Box>

      {/* ОСНОВНИЙ КОНТЕНТ */}
      <Box sx={{ display: 'flex', gap: 4, flexDirection: { xs: 'column', md: 'row' } }}>

        {/* ЛІВА КОЛОНКА (Таймлайн) */}
        <Box sx={{ flex: '0 0 350px' }}>
          <Box sx={{ bgcolor: '#FFF', p: 3, borderRadius: '24px', boxShadow: '0px 4px 20px rgba(21, 28, 34, 0.03)' }}>
            <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 4 }}>
              <Typography variant="h6" sx={{ fontWeight: 800, color: '#151C22' }}>Виконані процедури</Typography>
              <Box sx={{ bgcolor: '#E2E8F0', px: 2, py: 0.5, borderRadius: '12px' }}>
                <Typography variant="caption" sx={{ fontWeight: 800, color: '#464555' }}>
                  {new Date(details.startTime).toLocaleDateString('uk-UA', { day: '2-digit', month: 'long', year: 'numeric' }).toUpperCase()}
                </Typography>
              </Box>
            </Box>

            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2, position: 'relative' }}>
              {/* Вертикальна лінія таймлайну */}
              <Box sx={{ position: 'absolute', left: '16px', top: '24px', bottom: '24px', width: '2px', bgcolor: '#E2E8F0', zIndex: 0 }} />

              {details.timeline.map((proc, index) => {
                const isProcCancelled = proc.statusId === 3;
                const isProcCompleted = proc.statusId === 4;
                // Візуально відрізняємо статус процедури
                let iconColor = '#E2E8F0';
                let iconBg = '#F8FAFC';
                let Icon = null;

                if (isProcCompleted) {
                  iconColor = '#10B981';
                  iconBg = 'rgba(16, 185, 129, 0.1)';
                  Icon = CheckCircleIcon;
                } else if (isProcCancelled) {
                  iconColor = '#8A94A6';
                  iconBg = '#F1F5F9';
                  Icon = HighlightOffIcon;
                } else {
                  // Для запланованих, якщо раптом вони тут (не повинно бути для завершеного прийому)
                  iconColor = '#E2E8F0';
                  iconBg = '#F8FAFC';
                  Icon = CheckCircleIcon; // Default placeholder
                }

                return (
                  <Box key={proc.id} sx={{ display: 'flex', gap: 2, position: 'relative', zIndex: 1, opacity: isProcCancelled ? 0.6 : 1 }}>
                    <Box sx={{ width: '34px', height: '34px', borderRadius: '50%', bgcolor: iconBg, display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                      <Icon sx={{ color: iconColor, fontSize: '1.2rem' }} />
                    </Box>

                    <Paper elevation={0} sx={{ flexGrow: 1, p: 2, borderRadius: '16px', bgcolor: isProcCancelled ? '#F8FAFC' : '#ECFDF5' }}>
                      <Typography sx={{ fontWeight: 800, color: '#151C22', mb: 0.5, lineHeight: 1.2, fontSize: '0.9rem', textDecoration: isProcCancelled ? 'line-through' : 'none' }}>
                        {proc.name}
                      </Typography>
                      <Typography variant="caption" sx={{ color: '#8A94A6', fontWeight: 600, textDecoration: isProcCancelled ? 'line-through' : 'none' }}>
                        {proc.timeRange} • {proc.doctorName}
                      </Typography>
                    </Paper>
                  </Box>
                );
              })}
            </Box>
          </Box>
        </Box>

        {/* ПРАВА КОЛОНКА (Протокол та Матеріали) */}
        <Box sx={{ flexGrow: 1, display: 'flex', flexDirection: 'column', gap: 4 }}>

          {/* Медичний протокол */}
          <Box sx={{ bgcolor: '#FFF', p: 4, borderRadius: '24px', boxShadow: '0px 4px 20px rgba(21, 28, 34, 0.03)' }}>
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5, mb: 4 }}>
              <MedicalServicesIcon sx={{ color: '#3525CD' }} />
              <Typography variant="h5" sx={{ fontWeight: 800, color: '#151C22' }}>Медичний протокол</Typography>
            </Box>

            <Typography variant="caption" sx={{ fontWeight: 800, color: '#8A94A6', mb: 1.5, display: 'block', letterSpacing: '0.5px', textTransform: 'uppercase' }}>
              Скарги та об'єктивні дані:
            </Typography>
            <Box sx={{ bgcolor: '#F8FAFC', p: 3, borderRadius: '16px', mb: 4, minHeight: '100px' }}>
              <Typography sx={{ color: '#464555', fontSize: '0.95rem', lineHeight: 1.6 }}>
                {details.description || 'Немає записів'}
              </Typography>
            </Box>

            <Typography variant="caption" sx={{ fontWeight: 800, color: '#8A94A6', mb: 1.5, display: 'block', letterSpacing: '0.5px', textTransform: 'uppercase' }}>
              Висновок лікаря та рекомендації:
            </Typography>
            <Box sx={{ bgcolor: '#F8FAFC', p: 3, borderRadius: '16px', minHeight: '100px' }}>
              <Typography sx={{ color: '#464555', fontSize: '0.95rem', lineHeight: 1.6 }}>
                {details.recommendations || 'Немає записів'}
              </Typography>
            </Box>
          </Box>

          {/* Списані матеріали */}
          <Box sx={{ bgcolor: '#FFF', p: 4, borderRadius: '24px', boxShadow: '0px 4px 20px rgba(21, 28, 34, 0.03)' }}>
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5, mb: 4 }}>
              <ScienceIcon sx={{ color: '#3525CD' }} />
              <Typography variant="h5" sx={{ fontWeight: 800, color: '#151C22' }}>Списані матеріали</Typography>
            </Box>

            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
              {details.usedMaterials?.length === 0 ? (
                <Typography sx={{ color: '#8A94A6', textAlign: 'center', py: 2, fontWeight: 600 }}>Матеріали не списувались</Typography>
              ) : (
                details.usedMaterials?.map(mat => (
                  <Box key={mat.id} sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', p: 2.5, bgcolor: '#F8FAFC', borderRadius: '16px' }}>
                    <Box sx={{ display: 'flex', alignItems: 'center', gap: 2 }}>
                      <Box sx={{ width: 40, height: 40, borderRadius: '50%', bgcolor: '#FFF', display: 'flex', alignItems: 'center', justifyContent: 'center', boxShadow: '0px 2px 8px rgba(21,28,34,0.05)' }}>
                        <ScienceIcon sx={{ color: '#3525CD', fontSize: '1.2rem' }} />
                      </Box>
                      <Box>
                        <Typography sx={{ fontWeight: 800, color: '#151C22', fontSize: '0.95rem', mb: 0.25 }}>{mat.name}</Typography>
                        <Typography variant="caption" sx={{ color: '#8A94A6', fontWeight: 600 }}>{mat.category}</Typography>
                      </Box>
                    </Box>

                    <Box sx={{ bgcolor: '#FFF', px: 3, py: 1, borderRadius: '12px', boxShadow: '0px 2px 8px rgba(21,28,34,0.05)' }}>
                      <Typography sx={{ fontWeight: 800, color: '#151C22' }}>{mat.quantity}</Typography>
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

export default AppointmentDetailsPage;
