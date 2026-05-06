import React from 'react';
import { Navigate } from 'react-router-dom';
import { useSelector } from 'react-redux';
import { Box, CircularProgress, Typography } from '@mui/material';
import { useGetMyDoctorProfileQuery } from '../features/api/apiSlice';

// ============================================================
//   /profile  →  /doctor/:doctorId
//
//   Resolves the SQL DoctorID for the currently logged-in Firebase
//   user. Two paths:
//
//   1. Fast path — Redux already has `auth.user.doctorId` (saved at
//      login from the Firestore doc). Redirect immediately.
//   2. Slow path — fall back to GET /doctors/me, which does the
//      full token verification + Firestore + SQL chain server-side.
// ============================================================
const DoctorMeRedirect = () => {
  const { user, role } = useSelector((s) => s.auth);

  // Only doctors should land here.
  if (role !== 'Doctor') {
    return (
      <Box sx={{ p: 4 }}>
        <Typography color="error">
          Ця сторінка доступна лише для користувачів із роллю «Doctor».
        </Typography>
      </Box>
    );
  }

  // Fast path.
  if (user?.doctorId) {
    return <Navigate to={`/doctor/${user.doctorId}`} replace />;
  }

  // Slow path — ask the backend.
  const { data, isLoading, isError, error } = useGetMyDoctorProfileQuery();

  if (isLoading) {
    return (
      <Box sx={{ display: 'flex', justifyContent: 'center', mt: 8 }}>
        <CircularProgress />
      </Box>
    );
  }

  if (isError || !data?.doctorId) {
    return (
      <Box sx={{ p: 4 }}>
        <Typography color="error" sx={{ fontWeight: 600, mb: 1 }}>
          Не вдалося завантажити профіль лікаря.
        </Typography>
        <Typography variant="body2" color="textSecondary">
          {error?.data?.message ||
            'Перевірте, що в Firestore користувача задано поле `doctorId`, яке вказує на існуючий запис у таблиці Doctors.'}
        </Typography>
      </Box>
    );
  }

  return <Navigate to={`/doctor/${data.doctorId}`} replace />;
};

export default DoctorMeRedirect;
