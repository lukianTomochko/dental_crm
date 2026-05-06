import React, { useState } from 'react';
import { useDispatch } from 'react-redux';
import { signInWithEmailAndPassword } from 'firebase/auth';
import { collection, query, where, getDocs, limit } from 'firebase/firestore';
import { auth, db } from '../config/firebase';
import { setCredentials } from '../features/auth/authSlice';
import {
  Box, Button, TextField, Typography, Paper, Alert, Checkbox, FormControlLabel,
  Link, InputAdornment, IconButton, Dialog, DialogTitle, DialogContent,
  DialogActions, List, ListItem, ListItemText, Divider, CircularProgress,
  Avatar,
} from '@mui/material';
import LocalPhoneOutlinedIcon from '@mui/icons-material/LocalPhoneOutlined';
import BusinessOutlinedIcon from '@mui/icons-material/BusinessOutlined';
import ShieldOutlinedIcon from '@mui/icons-material/ShieldOutlined';
import VerifiedUserOutlinedIcon from '@mui/icons-material/VerifiedUserOutlined';
import VisibilityOutlinedIcon from '@mui/icons-material/VisibilityOutlined';
import VisibilityOffOutlinedIcon from '@mui/icons-material/VisibilityOffOutlined';
import customLogo from '../assets/IconToothAuth.svg';

const LoginPage = () => {
  const [login, setLogin] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [rememberMe, setRememberMe] = useState(false);
  const [adminsOpen, setAdminsOpen] = useState(false);
  const [adminsList, setAdminsList] = useState([]);
  const [adminsLoading, setAdminsLoading] = useState(false);
  const [adminsError, setAdminsError] = useState('');
  const dispatch = useDispatch();

  const handleOpenAdmins = async () => {
    setAdminsOpen(true);
    if (adminsList.length > 0) return;
    setAdminsLoading(true);
    setAdminsError('');
    try {
      const res = await fetch('http://localhost:3000/users/system-admins');
      if (!res.ok) throw new Error('server error');
      setAdminsList(await res.json());
    } catch {
      setAdminsError('Не вдалося завантажити список адміністраторів');
    } finally {
      setAdminsLoading(false);
    }
  };

  const handleClickShowPassword = () => setShowPassword((show) => !show);

  const handleLogin = async (e) => {
    e.preventDefault();
    setError('');
    try {
      // Firebase Auth requires an email; look up the Firestore doc to resolve it from the username.
      const usersCol = collection(db, 'users');
      const q = query(usersCol, where('login', '==', login.trim()), limit(1));
      const snap = await getDocs(q);

      if (snap.empty) {
        setError('Невірний логін або пароль');
        return;
      }

      const userDoc = snap.docs[0];
      const firestoreData = userDoc.data() || {};
      const realEmail = firestoreData.email;

      if (!realEmail) {
        setError('У користувача не вказана пошта в Firestore');
        return;
      }

      const userCredential = await signInWithEmailAndPassword(auth, realEmail, password);
      const firebaseToken = await userCredential.user.getIdToken();

      // Clinics live in SQL, not Firestore. Non-blocking — falls back to empty string on error.
      let clinicName = '';
      const clinicId = firestoreData.clinicId ?? null;
      if (clinicId != null) {
        try {
          const res = await fetch('http://localhost:3000/supply/clinics');
          if (res.ok) {
            const clinics = await res.json();
            const match = (clinics || []).find(
              (c) => Number(c.id) === Number(clinicId),
            );
            if (match) clinicName = match.name || '';
          }
        } catch (e) {
          console.warn('Не вдалося отримати назву клініки:', e);
        }
      }

      dispatch(setCredentials({
        user: {
          uid: userCredential.user.uid,
          login: firestoreData.login,
          fullName: firestoreData.fullName || '',
          clinicId,
          clinicName,
          // Links to the SQL Doctors record; used by /profile to avoid an extra fetch.
          doctorId:
            firestoreData.doctorId != null ? Number(firestoreData.doctorId) : null,
        },
        role: firestoreData.role || 'User',
        token: firebaseToken,
        persist: rememberMe,
      }));
    } catch (err) {
      console.error(err);
      setError('Невірний логін або пароль');
    }
  };

  return (
    <Box sx={{ minHeight: '100vh', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', p: 2 }}>
      <Paper sx={{ p: { xs: 4, md: 6 }, width: '100%', maxWidth: 440, display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
        
        {/* Логотип (Імітація з макету) */}
        <Box sx={{ width: 48, height: 48, borderRadius: '50%', bgcolor: '#EDF4FC', display: 'flex', alignItems: 'center', justifyContent: 'center', mb: 3 }}>
          <Box 
          component="img" 
          src={customLogo} 
          alt="Dental CRM Logo" 
          sx={{ width: 20, height: 20}} 
        />
        </Box>

        <Typography variant="h5" gutterBottom>
          Вхід у систему
        </Typography>
        <Typography variant="body2" color="textSecondary" align="center" sx={{ mb: 4, px: 2 }}>
          Вітаємо у Clinical Sanctuary. Будь ласка, введіть ваші дані.
        </Typography>

        {error && <Alert severity="error" sx={{ mb: 3, width: '100%', borderRadius: 3 }}>{error}</Alert>}

        <form onSubmit={handleLogin} style={{ width: '100%' }}>
          {/* ПОЛЕ ЛОГІНУ (Звичайне текстове поле) */}
          <Box sx={{ mb: 2.5 }}>
            <Typography variant="caption" sx={{ color: '#464555', fontWeight: 600, letterSpacing: 0.5, mb: 1, display: 'block', textTransform: 'uppercase' }}>
              Логін
            </Typography>
            <TextField
              fullWidth
              type="text" // Тут просто текст
              placeholder="Ваш логін"
              value={login}
              onChange={(e) => setLogin(e.target.value)}
              required
            />
          </Box>

          {/* ПОЛЕ ПАРОЛЯ */}
          <Box sx={{ mb: 2 }}>
            <Typography variant="caption" sx={{ color: '#464555', fontWeight: 600, letterSpacing: 0.5, mb: 1, display: 'block', textTransform: 'uppercase' }}>
              Пароль
            </Typography>
            <TextField
              fullWidth
              type={showPassword ? 'text' : 'password'}
              placeholder="Ваш пароль"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
              slotProps={{
                input: {
                  endAdornment: (
                    <InputAdornment position="end">
                      <IconButton
                        aria-label="toggle password visibility"
                        onClick={handleClickShowPassword}
                        edge="end"
                        sx={{ color: '#464555' }}
                      >
                        {showPassword ? <VisibilityOffOutlinedIcon /> : <VisibilityOutlinedIcon />}
                      </IconButton>
                    </InputAdornment>
                  ),
                },
              }}
            />
          </Box>

          <FormControlLabel
            control={
              <Checkbox
                size="small"
                checked={rememberMe}
                onChange={(e) => setRememberMe(e.target.checked)}
                sx={{ color: '#C3C0FF', '&.Mui-checked': { color: '#4F46E5' } }}
              />
            }
            label={<Typography variant="body2" color="textSecondary">Запам'ятати мене</Typography>}
            sx={{ mb: 3 }}
          />

          <Button type="submit" fullWidth variant="contained" size="large" sx={{ mb: 4 }}>
            Увійти
          </Button>
        </form>

        <Typography variant="body2" color="textSecondary" align="center">
          Немає облікового запису?{' '}
          <Link
            component="button"
            type="button"
            underline="hover"
            onClick={handleOpenAdmins}
            sx={{ color: '#3525CD', fontWeight: 600, cursor: 'pointer' }}
          >
            Зв'язатися з адміністратором
          </Link>
        </Typography>
      </Paper>

      {/* ADMIN CONTACT MODAL */}
      <Dialog
        open={adminsOpen}
        onClose={() => setAdminsOpen(false)}
        maxWidth="sm"
        fullWidth
        PaperProps={{ sx: { borderRadius: '20px', p: 1 } }}
      >
        <DialogTitle sx={{ fontWeight: 800, fontSize: '1.15rem', color: '#151C22' }}>
          Системні адміністратори
        </DialogTitle>
        <DialogContent sx={{ pt: 0 }}>
          {adminsLoading && (
            <Box sx={{ display: 'flex', justifyContent: 'center', py: 4 }}>
              <CircularProgress size={32} sx={{ color: '#3525CD' }} />
            </Box>
          )}
          {adminsError && (
            <Alert severity="error" sx={{ borderRadius: '12px', mb: 1 }}>{adminsError}</Alert>
          )}
          {!adminsLoading && !adminsError && adminsList.length === 0 && (
            <Typography sx={{ color: '#8A94A6', textAlign: 'center', py: 3 }}>
              Адміністраторів не знайдено
            </Typography>
          )}
          {!adminsLoading && adminsList.length > 0 && (
            <List disablePadding>
              {adminsList.map((admin, idx) => (
                <React.Fragment key={idx}>
                  {idx > 0 && <Divider />}
                  <ListItem alignItems="flex-start" sx={{ px: 0, py: 1.5 }}>
                    <Avatar
                      sx={{
                        bgcolor: '#EEF2FF', color: '#3525CD',
                        fontWeight: 800, mr: 2, width: 44, height: 44,
                        fontSize: '1rem',
                      }}
                    >
                      {(admin.fullName || '?').charAt(0).toUpperCase()}
                    </Avatar>
                    <ListItemText
                      primary={
                        <Typography sx={{ fontWeight: 700, color: '#151C22', fontSize: '0.95rem' }}>
                          {admin.fullName || '—'}
                        </Typography>
                      }
                      secondary={
                        <Box sx={{ mt: 0.5, display: 'flex', flexDirection: 'column', gap: 0.25 }}>
                          <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.75 }}>
                            <BusinessOutlinedIcon sx={{ fontSize: 14, color: '#8A94A6' }} />
                            <Typography sx={{ fontSize: '0.82rem', color: '#464555' }}>
                              {admin.clinicName || '—'}
                            </Typography>
                          </Box>
                          <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.75 }}>
                            <LocalPhoneOutlinedIcon sx={{ fontSize: 14, color: '#8A94A6' }} />
                            <Typography
                              component="a"
                              href={`tel:${admin.phone}`}
                              sx={{ fontSize: '0.82rem', color: '#3525CD', fontWeight: 600, textDecoration: 'none' }}
                            >
                              {admin.phone || '—'}
                            </Typography>
                          </Box>
                        </Box>
                      }
                    />
                  </ListItem>
                </React.Fragment>
              ))}
            </List>
          )}
        </DialogContent>
        <DialogActions sx={{ px: 3, pb: 2 }}>
          <Button
            onClick={() => setAdminsOpen(false)}
            sx={{ textTransform: 'none', fontWeight: 600, color: '#3525CD', borderRadius: '12px' }}
          >
            Закрити
          </Button>
        </DialogActions>
      </Dialog>

      {/* Футер безпеки */}
      <Box sx={{ display: 'flex', gap: 3, mt: 4, opacity: 0.6 }}>
        <Typography variant="caption" sx={{ display: 'flex', alignItems: 'center', gap: 0.5, fontWeight: 600, color: '#464555' }}>
          <ShieldOutlinedIcon fontSize="small" /> SECURE ACCESS
        </Typography>
        <Typography variant="caption" sx={{ display: 'flex', alignItems: 'center', gap: 0.5, fontWeight: 600, color: '#464555' }}>
          <VerifiedUserOutlinedIcon fontSize="small" /> HIPAA COMPLIANT
        </Typography>
      </Box>
    </Box>
  );
};

export default LoginPage;