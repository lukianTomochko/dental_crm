import React, { useMemo, useState } from 'react';
import { Link as RouterLink } from 'react-router-dom';
import {
  Alert,
  Box,
  Button,
  Card,
  CardContent,
  CircularProgress,
  Dialog,
  DialogActions,
  DialogContent,
  DialogContentText,
  DialogTitle,
  IconButton,
  InputAdornment,
  Snackbar,
  Stack,
  TextField,
  Typography,
  Pagination,
} from '@mui/material';
import AddIcon from '@mui/icons-material/Add';
import SearchIcon from '@mui/icons-material/Search';
import EditOutlinedIcon from '@mui/icons-material/EditOutlined';
import DeleteOutlineOutlinedIcon from '@mui/icons-material/DeleteOutlineOutlined';
import LocationOnOutlinedIcon from '@mui/icons-material/LocationOnOutlined';
import PhoneOutlinedIcon from '@mui/icons-material/PhoneOutlined';
import MeetingRoomOutlinedIcon from '@mui/icons-material/MeetingRoomOutlined';
import ArrowForwardIosOutlinedIcon from '@mui/icons-material/ArrowForwardIosOutlined';

import {
  useGetClinicsDirectoryQuery,
  useDeleteClinicMutation,
} from '../../features/api/apiSlice';
import ClinicModal from './ClinicModal';

const PAGE_BG = '#F6FAFF';
const PRIMARY = '#3525CD';
const TEXT_PRIMARY = '#151C22';
const TEXT_MUTED = '#64748B';
const BORDER = '#E2E8F0';
const SOFT_PRIMARY = '#EEF2FF';
const DANGER = '#DC2626';

const PAGE_SIZE = 6;

// Top-level grid view: search + create button + paginated cards.
const ClinicsGrid = () => {
  const { data: clinics = [], isLoading, isError } = useGetClinicsDirectoryQuery();
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);

  // Modal + dialog + toast state. All state lives at the page level so
  // ClinicCard stays presentational and can be reused later.
  const [modal, setModal] = useState({ open: false, mode: 'create', clinic: null });
  const [confirmDelete, setConfirmDelete] = useState(null); // clinic | null
  const [toast, setToast] = useState({ open: false, message: '', severity: 'success' });

  const [deleteClinic, { isLoading: isDeleting }] = useDeleteClinicMutation();

  const openCreate = () => setModal({ open: true, mode: 'create', clinic: null });
  const openEdit = (clinic) => setModal({ open: true, mode: 'edit', clinic });
  const closeModal = () => setModal((m) => ({ ...m, open: false }));

  // Delete handler with proper error catching: a 400 from the backend
  // (clinic not empty) surfaces as a red toast, success as a green one.
  const onConfirmDelete = async () => {
    if (!confirmDelete) return;
    try {
      await deleteClinic(confirmDelete.id).unwrap();
      setToast({ open: true, message: 'Клініку видалено', severity: 'success' });
      setConfirmDelete(null);
    } catch (err) {
      const msg =
        err?.data?.message ||
        'Не вдалося видалити клініку. Спробуйте ще раз.';
      setToast({
        open: true,
        message: Array.isArray(msg) ? msg.join('; ') : String(msg),
        severity: 'error',
      });
      setConfirmDelete(null);
    }
  };

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return clinics;
    return clinics.filter((c) =>
      [c.name, c.address, c.city].some((v) => (v || '').toLowerCase().includes(q)),
    );
  }, [clinics, search]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const paged = filtered.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);

  return (
    <Box sx={{ bgcolor: PAGE_BG, minHeight: '100%', p: { xs: 2, md: 4 } }}>
      {/* Header row: search + create button */}
      <Stack
        direction={{ xs: 'column', md: 'row' }}
        spacing={2}
        alignItems={{ md: 'center' }}
        justifyContent="space-between"
        sx={{ mb: 3 }}
      >
        <TextField
          size="small"
          placeholder="Пошук за назвою або адресою..."
          value={search}
          onChange={(e) => {
            setSearch(e.target.value);
            setPage(1);
          }}
          sx={{ width: { xs: '100%', md: 420 }, bgcolor: '#fff', borderRadius: '999px' }}
          InputProps={{
            sx: { borderRadius: '999px' },
            startAdornment: (
              <InputAdornment position="start">
                <SearchIcon sx={{ color: TEXT_MUTED }} />
              </InputAdornment>
            ),
          }}
        />
        <Button
          startIcon={<AddIcon />}
          onClick={openCreate}
          sx={{
            bgcolor: PRIMARY,
            color: '#fff',
            borderRadius: '999px',
            textTransform: 'none',
            fontWeight: 700,
            px: 3,
            py: 1.4,
            '&:hover': { bgcolor: '#2C1FB0' },
          }}
        >
          Створити клініку
        </Button>
      </Stack>

      <Typography variant="h4" sx={{ fontWeight: 800, color: TEXT_PRIMARY }}>
        Управління клініками
      </Typography>
      <Typography sx={{ color: TEXT_MUTED, mt: 0.5, mb: 4 }}>
        Огляд та керування філіями Sanctuary Dental.
      </Typography>

      {isLoading && (
        <Box sx={{ display: 'flex', justifyContent: 'center', py: 8 }}>
          <CircularProgress />
        </Box>
      )}
      {isError && (
        <Typography sx={{ color: DANGER }}>Не вдалося завантажити клініки.</Typography>
      )}

      {!isLoading && !isError && (
        <>
          <Box
            sx={{
              display: 'grid',
              gap: 3,
              gridTemplateColumns: {
                xs: '1fr',
                md: 'repeat(2, 1fr)',
                lg: 'repeat(3, 1fr)',
              },
            }}
          >
            {paged.map((c) => (
              <ClinicCard
                key={c.id}
                clinic={c}
                onEdit={() => openEdit(c)}
                onDelete={() => setConfirmDelete(c)}
              />
            ))}
          </Box>

          {totalPages > 1 && (
            <Box sx={{ display: 'flex', justifyContent: 'flex-end', mt: 4 }}>
              <Pagination
                count={totalPages}
                page={page}
                onChange={(_, p) => setPage(p)}
                shape="rounded"
                sx={{
                  '& .Mui-selected': { bgcolor: `${PRIMARY} !important`, color: '#fff !important' },
                }}
              />
            </Box>
          )}
        </>
      )}

      {/* Create / Edit modal. The same component handles both modes
          via the `mode` prop. */}
      <ClinicModal
        open={modal.open}
        mode={modal.mode}
        clinic={modal.clinic}
        onClose={closeModal}
        onSaved={(message) => setToast({ open: true, message, severity: 'success' })}
      />

      {/* Confirm-delete dialog. The crucial server error (clinic not
          empty) is surfaced via the toast below, not here. */}
      <Dialog
        open={Boolean(confirmDelete)}
        onClose={isDeleting ? undefined : () => setConfirmDelete(null)}
        PaperProps={{ sx: { borderRadius: 3 } }}
      >
        <DialogTitle sx={{ fontWeight: 800 }}>Видалити клініку?</DialogTitle>
        <DialogContent>
          <DialogContentText>
            Ви впевнені, що хочете видалити «<b>{confirmDelete?.name}</b>»?{' '}
            Цю дію неможливо скасувати.
          </DialogContentText>
        </DialogContent>
        <DialogActions sx={{ p: 2 }}>
          <Button onClick={() => setConfirmDelete(null)} disabled={isDeleting} sx={{ color: PRIMARY, textTransform: 'none', fontWeight: 700 }}>
            Скасувати
          </Button>
          <Button
            onClick={onConfirmDelete}
            disabled={isDeleting}
            startIcon={isDeleting ? <CircularProgress size={16} sx={{ color: '#fff' }} /> : null}
            sx={{
              bgcolor: DANGER,
              color: '#fff',
              borderRadius: '999px',
              textTransform: 'none',
              fontWeight: 700,
              px: 3,
              '&:hover': { bgcolor: '#B91C1C' },
              '&.Mui-disabled': { bgcolor: DANGER, color: '#fff', opacity: 0.55 },
            }}
          >
            Видалити
          </Button>
        </DialogActions>
      </Dialog>

      {/* Toast — success on save/delete, error when the conditional
          delete is rejected by the backend. */}
      <Snackbar
        open={toast.open}
        autoHideDuration={5000}
        onClose={() => setToast((t) => ({ ...t, open: false }))}
        anchorOrigin={{ vertical: 'bottom', horizontal: 'right' }}
      >
        <Alert
          severity={toast.severity}
          onClose={() => setToast((t) => ({ ...t, open: false }))}
          sx={{ borderRadius: '12px', maxWidth: 480 }}
        >
          {toast.message}
        </Alert>
      </Snackbar>
    </Box>
  );
};

// Single clinic tile. Edit/Delete are now wired through props so the
// host page can drive the modal/dialog state.
const ClinicCard = ({ clinic, onEdit, onDelete }) => (
  <Card
    elevation={0}
    sx={{
      borderRadius: 1,
      border: `1px solid ${BORDER}`,
      bgcolor: '#fff',
      transition: 'transform 0.15s ease, box-shadow 0.15s ease',
      '&:hover': { transform: 'translateY(-2px)', boxShadow: '0 12px 24px rgba(15, 23, 42, 0.08)' },
    }}
  >
    <CardContent sx={{ p: 3, display: 'flex', flexDirection: 'column', gap: 2 }}>
      <Stack direction="row" justifyContent="space-between" alignItems="flex-start">
        <Typography sx={{ fontWeight: 800, fontSize: 22, color: TEXT_PRIMARY, pr: 1 }}>
          {clinic.name}
        </Typography>
        <Stack direction="row" spacing={0.5}>
          <IconButton size="small" onClick={onEdit} sx={{ color: PRIMARY }}>
            <EditOutlinedIcon fontSize="small" />
          </IconButton>
          <IconButton size="small" onClick={onDelete} sx={{ color: DANGER }}>
            <DeleteOutlineOutlinedIcon fontSize="small" />
          </IconButton>
        </Stack>
      </Stack>

      <InfoRow icon={<LocationOnOutlinedIcon />}>
        {clinic.address}
      </InfoRow>

      <InfoChip
        icon={<PhoneOutlinedIcon sx={{ color: PRIMARY }} />}
        label="Контакт"
        value={clinic.phone || '—'}
      />
      {/* Clickable: takes the user to the rooms management view. The
          whole chip is the hit target, with an explicit chevron on
          the right to communicate "drill in". */}
      <InfoChip
        icon={<MeetingRoomOutlinedIcon sx={{ color: PRIMARY }} />}
        label="Кількість"
        value={`Кабінети: ${clinic.roomCount}`}
        to={`/clinics/${clinic.id}/rooms`}
        trailingIcon={<ArrowForwardIosOutlinedIcon sx={{ fontSize: 14, color: PRIMARY }} />}
      />

      <Stack direction="row" spacing={1} sx={{ mt: 1 }}>
        <Button
          component={RouterLink}
          to={`/clinics/${clinic.id}/staff`}
          variant="outlined"
          fullWidth
          sx={{
            borderRadius: '999px',
            textTransform: 'none',
            fontWeight: 600,
            color: PRIMARY,
            borderColor: BORDER,
          }}
        >
          Працівники
        </Button>
        <Button
          component={RouterLink}
          to={`/clinics/${clinic.id}/schedule`}
          variant="outlined"
          fullWidth
          sx={{
            borderRadius: '999px',
            textTransform: 'none',
            fontWeight: 600,
            color: PRIMARY,
            borderColor: BORDER,
          }}
        >
          Графік роботи
        </Button>
      </Stack>
    </CardContent>
  </Card>
);

const InfoRow = ({ icon, children }) => (
  <Stack direction="row" spacing={1} alignItems="flex-start" sx={{ color: TEXT_MUTED, height: '42px' }}>
    {React.cloneElement(icon, { sx: { fontSize: 18, mt: '2px', color: TEXT_MUTED } })}
    <Typography sx={{ fontSize: 14 }}>{children}</Typography>
  </Stack>
);

// Reusable info chip. When `to` is supplied the entire chip becomes a
// router link and renders the optional trailing icon as a drill-in
// affordance.
const InfoChip = ({ icon, label, value, to, trailingIcon }) => {
  const interactive = Boolean(to);
  return (
    <Stack
      {...(interactive ? { component: RouterLink, to } : {})}
      direction="row"
      spacing={1.5}
      alignItems="center"
      sx={{
        bgcolor: SOFT_PRIMARY,
        borderRadius: '999px',
        px: 2,
        py: 1,
        textDecoration: 'none',
        cursor: interactive ? 'pointer' : 'default',
        transition: 'background-color 0.15s ease',
        '&:hover': interactive ? { bgcolor: '#E0E7FF' } : undefined,
      }}
    >
      {icon}
      <Box sx={{ flex: 1, minWidth: 0 }}>
        <Typography sx={{ fontSize: 11, color: TEXT_MUTED, fontWeight: 600 }}>{label}</Typography>
        <Typography sx={{ fontSize: 14, color: TEXT_PRIMARY, fontWeight: 700 }}>{value}</Typography>
      </Box>
      {trailingIcon}
    </Stack>
  );
};

export default ClinicsGrid;
