import React from 'react';
import { useSelector } from 'react-redux';
import { useNavigate } from 'react-router-dom';
import { Popover, Stack, Button, Divider, Typography } from '@mui/material';
import PlayArrowIcon from '@mui/icons-material/PlayArrow';
import EditIcon from '@mui/icons-material/Edit';
import CloseIcon from '@mui/icons-material/Close';
import VisibilityIcon from '@mui/icons-material/Visibility';
import PaymentsIcon from '@mui/icons-material/Payments'; // Іконка оплати
import { useStartAppointmentMutation, useCancelAppointmentMutation } from '../../features/api/apiSlice';


const AppointmentMenu = ({ anchorEl, open, onClose, appointment, onStart, onEdit, onCancel, onPayment, hasActiveAppointment = false }) => {
  const navigate = useNavigate();
  const userRole = useSelector((state) => state.auth.role);
  if (!appointment) return null;

  const buttonStyle = {
    justifyContent: 'flex-start',
    textTransform: 'none',
    fontWeight: 600,
    borderRadius: '12px',
    px: 2,
    py: 1,
    fontSize: '0.85rem',
    fontFamily: 'Manrope',
  };

  return (
    <Popover
      open={open}
      anchorEl={anchorEl}
      onClose={onClose}
      anchorOrigin={{ vertical: 'bottom', horizontal: 'right' }}
      transformOrigin={{ vertical: 'top', horizontal: 'right' }}
      PaperProps={{
        sx: {
          p: 1.5,
          borderRadius: '20px',
          boxShadow: '0px 10px 40px rgba(21, 28, 34, 0.12)',
          minWidth: '220px',
          border: '1px solid #F0F4F8'
        }
      }}
    >
      <Stack spacing={0.5}>
        {/* СТАТУС: ЗАПЛАНОВАНО */}
        {appointment.status === 'Заплановано' && (
          <>
            <Button
              fullWidth startIcon={<PlayArrowIcon />}
              onClick={() => onStart(appointment.id)}
              disabled={hasActiveAppointment}
              sx={{
                ...buttonStyle,
                // Якщо заблокована - робимо сірою, якщо ні - синьою
                color: hasActiveAppointment ? '#8A94A6' : '#3525CD',
                bgcolor: hasActiveAppointment ? '#F0F4F8' : 'rgba(53, 37, 205, 0.08)',
                '&:hover': { bgcolor: hasActiveAppointment ? '#F0F4F8' : 'rgba(53, 37, 205, 0.15)' }
              }}
            >
              Почати прийом
            </Button>
            {userRole === 'Admin' && (
              <Button
                fullWidth
                onClick={() => onEdit(appointment)}
                sx={{ ...buttonStyle, color: '#464555', '&:hover': { bgcolor: '#F0F4F8' } }}
              >
                Редагувати
              </Button>
            )}
            <Button
              fullWidth
              onClick={() => onCancel(appointment.id)}
              sx={{ ...buttonStyle, color: '#E11D48', bgcolor: 'rgba(225, 29, 72, 0.08)', '&:hover': { bgcolor: 'rgba(225, 29, 72, 0.15)' } }}
            >
              Скасувати запис
            </Button>
          </>
        )}

        {/* СТАТУС: ОЧІКУЄ ОПЛАТИ */}
        {appointment.status === 'Очікує оплати' && (
          <>
            {userRole === 'Admin' && (
              <Button
                fullWidth
                onClick={() => { onPayment?.(appointment); onClose(); }}
                sx={{ ...buttonStyle, color: '#D18B14', bgcolor: 'rgba(245, 166, 35, 0.1)', '&:hover': { bgcolor: 'rgba(245, 166, 35, 0.2)' } }}
              >
                Прийняти оплату
              </Button>
            )}
            <Button
              fullWidth
              onClick={() => { navigate(`/appointments/${appointment.id}/details`); onClose(); }}
              sx={{ ...buttonStyle, color: '#464555', '&:hover': { bgcolor: '#F0F4F8' } }}
            >
              Деталі прийому
            </Button>
          </>
        )}

        {/*  СТАТУС: ВИКОНУЄТЬСЯ, ВИКОНАНО або СКАСОВАНО */}
        {(appointment.status === 'Виконується' || appointment.status === 'Виконано' || appointment.status === 'Скасовано') && (
          <Button
            fullWidth
            onClick={() => { navigate(`/appointments/${appointment.id}/details`); onClose(); }}
            sx={{ ...buttonStyle, color: '#3525CD', bgcolor: 'rgba(159, 153, 212, 0.08)', '&:hover': { bgcolor: 'rgba(53, 37, 205, 0.15)' } }}
          >
            Деталі прийому
          </Button>
        )}
      </Stack>
    </Popover>
  );
};

export default AppointmentMenu;