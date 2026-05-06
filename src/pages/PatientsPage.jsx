import React, { useState, useEffect, useMemo } from 'react';
import {
  Box, Typography, Button, TextField, InputAdornment, Select, MenuItem,
  ToggleButton, ToggleButtonGroup, Paper, Table, TableBody, TableCell,
  TableContainer, TableHead, TableRow, Pagination, CircularProgress, Alert,
  Snackbar, Dialog, DialogTitle, DialogContent, DialogActions, IconButton,
} from '@mui/material';
import SearchIcon from '@mui/icons-material/Search';
import PersonAddAlt1Icon from '@mui/icons-material/PersonAddAlt1';
import DeleteOutlinedIcon from '@mui/icons-material/DeleteOutlined';
import TrendingUpIcon from '@mui/icons-material/TrendingUp';
import GroupAddIcon from '@mui/icons-material/GroupAdd';
import ReceiptLongIcon from '@mui/icons-material/ReceiptLong';
import { useNavigate } from 'react-router-dom';
import { useSelector } from 'react-redux';
import BusinessIcon from '@mui/icons-material/Business';
import PublicIcon from '@mui/icons-material/Public';
import { useGetPatientsRegistryQuery, useDeletePatientMutation } from '../features/api/apiSlice';
import AddPatientModal from '../components/Modals/AddPatientModal';

// =====================
//   ХЕЛПЕРИ
// =====================
const formatCurrency = (amount) =>
  `${new Intl.NumberFormat('uk-UA', { maximumFractionDigits: 0 }).format(Number(amount) || 0)} ₴`;

const formatDate = (dateStr) => {
  if (!dateStr) return '—';
  const d = new Date(dateStr);
  if (isNaN(d.getTime())) return '—';
  const pad = (n) => (n < 10 ? '0' + n : '' + n);
  return `${pad(d.getDate())}.${pad(d.getMonth() + 1)}.${d.getFullYear()}`;
};

// "+380501234567" -> "+380 50 123 45 67"
const formatPhone = (phone) => {
  if (!phone) return '—';
  const digits = phone.replace(/\D/g, '');
  if (digits.length === 12 && digits.startsWith('380')) {
    const code = digits.slice(0, 3);
    const operator = digits.slice(3, 5);
    const a = digits.slice(5, 8);
    const b = digits.slice(8, 10);
    const c = digits.slice(10, 12);
    return `+${code} ${operator} ${a} ${b} ${c}`;
  }
  return phone;
};

// "28 років / 28 рік / 28 роки"
const formatAge = (age) => {
  if (age == null) return '—';
  const mod10 = age % 10;
  const mod100 = age % 100;
  if (mod10 === 1 && mod100 !== 11) return `${age} рік`;
  if (mod10 >= 2 && mod10 <= 4 && (mod100 < 12 || mod100 > 14)) return `${age} роки`;
  return `${age} років`;
};

// Debounce hook
const useDebouncedValue = (value, delay = 400) => {
  const [debounced, setDebounced] = useState(value);
  useEffect(() => {
    const t = setTimeout(() => setDebounced(value), delay);
    return () => clearTimeout(t);
  }, [value, delay]);
  return debounced;
};

// =====================
//   STAT WIDGET
// =====================
const StatWidget = ({ label, value, sub, Icon, iconBg, iconColor }) => (
  <Paper
    elevation={0}
    sx={{
      flex: 1,
      bgcolor: '#FFFFFF',
      borderRadius: '24px',
      p: 3,
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'space-between',
      gap: 2,
      boxShadow: '0px 4px 16px rgba(15, 23, 42, 0.04)',
      border: '1px solid #EEF1F6',
    }}
  >
    <Box>
      <Typography sx={{ color: '#8A94A6', fontSize: '0.7rem', fontWeight: 700, letterSpacing: '1px', textTransform: 'uppercase', mb: 1 }}>
        {label}
      </Typography>
      <Typography sx={{ fontWeight: 800, color: '#151C22', fontSize: '1.75rem', lineHeight: 1 }}>
        {value}
      </Typography>
      {sub && (
        <Typography sx={{ color: '#8A94A6', fontSize: '0.85rem', mt: 0.5 }}>
          {sub}
        </Typography>
      )}
    </Box>
    <Box
      sx={{
        width: 56, height: 56, borderRadius: '16px',
        bgcolor: iconBg, color: iconColor,
        display: 'flex', alignItems: 'center', justifyContent: 'center',
        flexShrink: 0,
      }}
    >
      <Icon sx={{ fontSize: 28 }} />
    </Box>
  </Paper>
);

// =====================
//   PAGE
// =====================
const PatientsPage = () => {
  const navigate = useNavigate();

  // Logged-in admin's clinic — used when scope === 'clinic'.
  const authUser = useSelector((s) => s.auth.user);
  const role = useSelector((s) => s.auth.role);
  const isDoctor = role === 'Doctor';
  const callerDoctorId = authUser?.doctorId || null;
  const adminClinicId = authUser?.clinicId ?? authUser?.ClinicID ?? null;

  // Filters / paging state
  const [searchInput, setSearchInput] = useState('');
  const search = useDebouncedValue(searchInput, 400);
  const [sort, setSort] = useState('newest');
  const [filter, setFilter] = useState('scheduled');
  // 'clinic' → only patients of admin's clinic; 'all' → system-wide.
  const [scope, setScope] = useState('clinic');
  const [page, setPage] = useState(1);
  const limit = 10;
  const [isAddOpen, setIsAddOpen] = useState(false);
  const [successToast, setSuccessToast] = useState({ open: false, message: '' });

  // Delete confirmation dialog
  const [deleteTarget, setDeleteTarget] = useState(null); // { id, fullName }
  const [deleteError, setDeleteError]   = useState('');
  const [deletePatient, { isLoading: isDeleting }] = useDeletePatientMutation();

  const handleDeleteConfirm = async () => {
    if (!deleteTarget) return;
    try {
      await deletePatient(deleteTarget.id).unwrap();
      setDeleteTarget(null);
      setSuccessToast({ open: true, message: `Пацієнта ${deleteTarget.fullName} видалено` });
    } catch (err) {
      const msg = err?.data?.message || err?.error || 'Не вдалося видалити пацієнта';
      setDeleteTarget(null);
      setDeleteError(String(msg));
    }
  };

  // Reset to page 1 whenever any filter/sort/scope changes.
  useEffect(() => { setPage(1); }, [search, sort, filter, scope]);

  const { data, isLoading, isFetching, isError } = useGetPatientsRegistryQuery({
    page,
    limit,
    search,
    sort,
    filter,
    clinicId: scope === 'clinic' ? adminClinicId : undefined,
    // RBAC: when a Лікар is logged in we let the backend hard-restrict
    // the registry to patients he has actually treated.
    role: isDoctor ? role : undefined,
    doctorId: isDoctor ? callerDoctorId : undefined,
  });

  const patients = data?.patients || [];
  const pagination = data?.pagination || { totalCount: 0, totalPages: 1, currentPage: 1 };
  const stats = data?.stats || { totalPatients: 0, activityToday: 0, newLastWeek: 0, totalDebt: 0 };

  const showingFrom = useMemo(() => (patients.length ? (page - 1) * limit + 1 : 0), [patients.length, page]);
  const showingTo = useMemo(() => (page - 1) * limit + patients.length, [patients.length, page]);

  return (
    <Box sx={{ flexGrow: 1, p: 4, bgcolor: '#F8FAFC', minHeight: '100vh' }}>
      {/* HEADER */}
      <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', mb: 3 }}>
        <Box>
          <Box sx={{ display: 'flex', alignItems: 'baseline', gap: 2 }}>
            <Typography sx={{ fontWeight: 800, fontSize: '2rem', color: '#151C22' }}>
              Реєстр пацієнтів
            </Typography>
            <Typography sx={{ color: '#8A94A6', fontSize: '1rem', fontWeight: 600 }}>
              Всього: {new Intl.NumberFormat('uk-UA').format(stats.totalPatients)}
            </Typography>
          </Box>
          <Typography sx={{ color: '#8A94A6', fontSize: '0.95rem', mt: 0.5 }}>
            Керуйте вашою базою клієнтів та історією лікування
          </Typography>
        </Box>
        {!isDoctor && (
        <Button
          variant="contained"
          startIcon={<PersonAddAlt1Icon />}
          onClick={() => setIsAddOpen(true)}
          sx={{
            bgcolor: '#3525CD', color: '#FFFFFF', textTransform: 'none', fontWeight: 700,
            borderRadius: '16px', px: 3, py: 1.25,
            boxShadow: '0px 8px 20px rgba(53, 37, 205, 0.25)',
            '&:hover': { bgcolor: '#2B1EB3' },
          }}
        >
          Додати пацієнта
        </Button>
        )}
      </Box>

      {/* CONTROL PANEL */}
      <Paper
        elevation={0}
        sx={{
          bgcolor: '#FFFFFF', borderRadius: '24px', p: 2, mb: 3,
          border: '1px solid #EEF1F6',
          boxShadow: '0px 4px 16px rgba(15, 23, 42, 0.04)',
          display: 'flex', alignItems: 'center', gap: 2, flexWrap: 'wrap',
        }}
      >
        <TextField
          placeholder="Пошук за ПІБ або телефоном..."
          value={searchInput}
          onChange={(e) => setSearchInput(e.target.value)}
          InputProps={{
            startAdornment: (
              <InputAdornment position="start">
                <SearchIcon sx={{ color: '#8A94A6' }} />
              </InputAdornment>
            ),
            sx: { borderRadius: '14px', bgcolor: '#F4F6FB' },
          }}
          sx={{
            flex: '1 1 280px',
            '& fieldset': { border: 'none' },
          }}
        />
        <Select
          value={sort}
          onChange={(e) => setSort(e.target.value)}
          sx={{
            minWidth: 260, borderRadius: '14px', bgcolor: '#F4F6FB',
            '& fieldset': { border: 'none' },
          }}
        >
          <MenuItem value="name_asc">Сортування: За алфавітом (А-Я)</MenuItem>
          <MenuItem value="name_desc">Сортування: За алфавітом (Я-А)</MenuItem>
          <MenuItem value="newest">Сортування: Спочатку нові</MenuItem>
          <MenuItem value="oldest">Сортування: Спочатку старі</MenuItem>
        </Select>
        <ToggleButtonGroup
          value={filter}
          exclusive
          onChange={(_, val) => val && setFilter(val)}
          sx={{
            bgcolor: '#F4F6FB', borderRadius: '14px', p: 0.5,
            '& .MuiToggleButton-root': {
              border: 'none', borderRadius: '10px !important', textTransform: 'none',
              fontWeight: 600, color: '#8A94A6', px: 2.5, py: 0.75,
              '&.Mui-selected': {
                bgcolor: '#FFFFFF', color: '#3525CD',
                boxShadow: '0px 2px 8px rgba(15, 23, 42, 0.06)',
                '&:hover': { bgcolor: '#FFFFFF' },
              },
            },
          }}
        >
          <ToggleButton value="all">Всі</ToggleButton>
          <ToggleButton value="scheduled">Заплановані</ToggleButton>
        </ToggleButtonGroup>

        {/* SCOPE TOGGLE: admin's clinic vs. all system patients */}
        <ToggleButtonGroup
          value={scope}
          exclusive
          onChange={(_, val) => val && setScope(val)}
          sx={{
            bgcolor: '#F4F6FB', borderRadius: '14px', p: 0.5,
            '& .MuiToggleButton-root': {
              border: 'none', borderRadius: '10px !important', textTransform: 'none',
              fontWeight: 600, color: '#8A94A6', px: 2.5, py: 0.75, gap: 0.75,
              '&.Mui-selected': {
                bgcolor: '#FFFFFF', color: '#3525CD',
                boxShadow: '0px 2px 8px rgba(15, 23, 42, 0.06)',
                '&:hover': { bgcolor: '#FFFFFF' },
              },
            },
          }}
        >
          <ToggleButton value="clinic">
            <BusinessIcon sx={{ fontSize: 18, mr: 0.75 }} />
            Моя клініка
          </ToggleButton>
          <ToggleButton value="all">
            <PublicIcon sx={{ fontSize: 18, mr: 0.75 }} />
            Усі пацієнти
          </ToggleButton>
        </ToggleButtonGroup>
      </Paper>

      {/* TABLE */}
      <Paper
        elevation={0}
        sx={{
          bgcolor: '#FFFFFF', borderRadius: '24px', mb: 3, overflow: 'hidden',
          border: '1px solid #EEF1F6',
          boxShadow: '0px 4px 16px rgba(15, 23, 42, 0.04)',
        }}
      >
        {isError && (
          <Alert severity="error" sx={{ m: 2, borderRadius: '12px' }}>
            Не вдалося завантажити список пацієнтів.
          </Alert>
        )}

        <TableContainer>
          <Table>
            <TableHead>
              <TableRow sx={{ '& th': { borderBottom: '1px solid #EEF1F6' } }}>
                <TableCell sx={{ color: '#8A94A6', fontSize: '0.7rem', fontWeight: 700, letterSpacing: '1px', py: 2, px: 3 }}>
                  ПАЦІЄНТ
                </TableCell>
                <TableCell sx={{ color: '#8A94A6', fontSize: '0.7rem', fontWeight: 700, letterSpacing: '1px' }}>
                  КОНТАКТИ
                </TableCell>
                <TableCell sx={{ color: '#8A94A6', fontSize: '0.7rem', fontWeight: 700, letterSpacing: '1px' }}>
                  ВІК / ДАТА НАР.
                </TableCell>
                <TableCell align="right" sx={{ color: '#8A94A6', fontSize: '0.7rem', fontWeight: 700, letterSpacing: '1px', px: 3 }}>
                  ДІЇ
                </TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {(isLoading || isFetching) && patients.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={4} sx={{ py: 6, textAlign: 'center', borderBottom: 'none' }}>
                    <CircularProgress size={32} />
                  </TableCell>
                </TableRow>
              ) : patients.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={4} sx={{ py: 6, textAlign: 'center', color: '#8A94A6', borderBottom: 'none' }}>
                    Пацієнтів не знайдено
                  </TableCell>
                </TableRow>
              ) : (
                patients.map((p) => (
                  <TableRow
                    key={p.id}
                    sx={{
                      '& td': { borderBottom: '1px solid #F4F6FB' },
                      '&:last-child td': { borderBottom: 'none' },
                      '&:hover': { bgcolor: '#FAFBFE' },
                    }}
                  >
                    <TableCell sx={{ py: 2.5, px: 3 }}>
                      <Typography sx={{ fontWeight: 700, color: '#151C22' }}>
                        {p.fullName || '—'}
                      </Typography>
                    </TableCell>
                    <TableCell>
                      <Typography sx={{ color: '#464555' }}>
                        {formatPhone(p.phone)}
                      </Typography>
                    </TableCell>
                    <TableCell>
                      <Typography sx={{ fontWeight: 700, color: '#151C22' }}>
                        {formatAge(p.age)}
                      </Typography>
                      <Typography sx={{ color: '#8A94A6', fontSize: '0.85rem' }}>
                        {formatDate(p.birthDate)}
                      </Typography>
                    </TableCell>
                    <TableCell align="right" sx={{ px: 3 }}>
                      <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'flex-end', gap: 1 }}>
                        <Button
                          variant="outlined"
                          onClick={() => navigate(`/patients/${p.id}`)}
                          sx={{
                            borderRadius: '14px', textTransform: 'none', fontWeight: 600,
                            color: '#151C22', borderColor: '#E2E8F0', px: 2.5,
                            '&:hover': { borderColor: '#3525CD', color: '#3525CD', bgcolor: '#FFFFFF' },
                          }}
                        >
                          Детальніше
                        </Button>
                        {!isDoctor && (
                          <IconButton
                            size="small"
                            onClick={() => setDeleteTarget({ id: p.id, fullName: p.fullName || '' })}
                            sx={{
                              color: '#DC2626',
                              border: '1px solid #FEE2E2',
                              borderRadius: '10px',
                              p: 0.75,
                              '&:hover': { bgcolor: '#FEF2F2' },
                            }}
                          >
                            <DeleteOutlinedIcon fontSize="small" />
                          </IconButton>
                        )}
                      </Box>
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </TableContainer>

        {/* PAGINATION FOOTER */}
        <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', px: 3, py: 2, borderTop: '1px solid #EEF1F6' }}>
          <Typography sx={{ color: '#8A94A6', fontSize: '0.9rem' }}>
            {pagination.totalCount > 0
              ? `Сторінка ${pagination.currentPage} з ${pagination.totalPages} (${showingFrom}–${showingTo} із ${pagination.totalCount})`
              : 'Сторінка 0 з 0'}
          </Typography>
          <Pagination
            count={pagination.totalPages}
            page={pagination.currentPage}
            onChange={(_, p) => setPage(p)}
            shape="rounded"
            sx={{
              '& .MuiPaginationItem-root': {
                borderRadius: '10px', fontWeight: 600, color: '#464555',
              },
              '& .Mui-selected': {
                bgcolor: '#3525CD !important', color: '#FFFFFF !important',
              },
            }}
          />
        </Box>
      </Paper>

      {/* ANALYTICS WIDGETS */}
      <Box sx={{ display: 'flex', gap: 3, flexWrap: 'wrap' }}>
        <StatWidget
          label="АКТИВНІСТЬ"
          value={stats.activityToday}
          sub="Пацієнтів сьогодні"
          Icon={TrendingUpIcon}
          iconBg="rgba(53, 37, 205, 0.08)"
          iconColor="#3525CD"
        />
        <StatWidget
          label="НОВІ ПАЦІЄНТИ"
          value={`+${stats.newLastWeek}`}
          sub="За останній тиждень"
          Icon={GroupAddIcon}
          iconBg="rgba(34, 197, 94, 0.10)"
          iconColor="#16A34A"
        />
        <StatWidget
          label="ЗАБОРГОВАНІСТЬ"
          value={formatCurrency(stats.totalDebt)}
          sub="Очікується оплати"
          Icon={ReceiptLongIcon}
          iconBg="rgba(244, 63, 94, 0.10)"
          iconColor="#E11D48"
        />
      </Box>

      {/* DELETE CONFIRMATION DIALOG */}
      <Dialog
        open={!!deleteTarget}
        onClose={() => !isDeleting && setDeleteTarget(null)}
        maxWidth="xs"
        fullWidth
        PaperProps={{ sx: { borderRadius: '20px', p: 1 } }}
      >
        <DialogTitle sx={{ fontWeight: 800, fontSize: '1.1rem', color: '#151C22', pb: 1 }}>
          Видалити пацієнта?
        </DialogTitle>
        <DialogContent>
          <Typography sx={{ color: '#464555', fontSize: '0.95rem' }}>
            Ви впевнені, що хочете видалити пацієнта{' '}
            <strong>{deleteTarget?.fullName}</strong>? Цю дію неможливо скасувати.
          </Typography>
        </DialogContent>
        <DialogActions sx={{ px: 3, pb: 2, gap: 1 }}>
          <Button
            onClick={() => setDeleteTarget(null)}
            disabled={isDeleting}
            sx={{ textTransform: 'none', fontWeight: 600, color: '#464555', borderRadius: '12px' }}
          >
            Скасувати
          </Button>
          <Button
            variant="contained"
            onClick={handleDeleteConfirm}
            disabled={isDeleting}
            sx={{
              bgcolor: '#DC2626', color: '#FFFFFF',
              textTransform: 'none', fontWeight: 700,
              borderRadius: '12px', px: 3,
              boxShadow: 'none',
              '&:hover': { bgcolor: '#B91C1C' },
              '&.Mui-disabled': { bgcolor: '#FCA5A5', color: '#FFFFFF' },
            }}
          >
            {isDeleting ? 'Видалення...' : 'Так, видалити'}
          </Button>
        </DialogActions>
      </Dialog>

      {/* CREATE PATIENT MODAL */}
      <AddPatientModal
        open={isAddOpen}
        onClose={() => setIsAddOpen(false)}
        onCreated={(patient) => {
          setSuccessToast({
            open: true,
            message: `Пацієнта ${patient?.fullName || ''} успішно створено`.trim(),
          });
        }}
      />

      {/* SUCCESS TOAST */}
      <Snackbar
        open={successToast.open}
        autoHideDuration={3500}
        onClose={() => setSuccessToast((s) => ({ ...s, open: false }))}
        anchorOrigin={{ vertical: 'bottom', horizontal: 'right' }}
      >
        <Alert
          severity="success"
          variant="filled"
          onClose={() => setSuccessToast((s) => ({ ...s, open: false }))}
          sx={{
            borderRadius: '12px',
            bgcolor: '#16A34A',
            color: '#FFFFFF',
            fontWeight: 600,
            boxShadow: '0px 8px 24px rgba(22, 163, 74, 0.25)',
            '& .MuiAlert-icon': { color: '#FFFFFF' },
          }}
        >
          {successToast.message}
        </Alert>
      </Snackbar>

      {/* DELETE ERROR TOAST */}
      <Snackbar
        open={!!deleteError}
        autoHideDuration={6000}
        onClose={() => setDeleteError('')}
        anchorOrigin={{ vertical: 'bottom', horizontal: 'right' }}
      >
        <Alert
          severity="error"
          variant="filled"
          onClose={() => setDeleteError('')}
          sx={{
            borderRadius: '12px',
            fontWeight: 600,
            boxShadow: '0px 8px 24px rgba(220, 38, 38, 0.20)',
          }}
        >
          {deleteError}
        </Alert>
      </Snackbar>
    </Box>
  );
};

export default PatientsPage;
