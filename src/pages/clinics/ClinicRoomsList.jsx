import React, { useState } from 'react';
import { useParams } from 'react-router-dom';
import {
  Alert,
  Avatar,
  Box,
  Button,
  CircularProgress,
  Dialog,
  DialogActions,
  DialogContent,
  DialogContentText,
  DialogTitle,
  IconButton,
  Pagination,
  Paper,
  Snackbar,
  Stack,
  Typography,
} from '@mui/material';
import AddIcon from '@mui/icons-material/Add';
import EditOutlinedIcon from '@mui/icons-material/EditOutlined';
import DeleteOutlineOutlinedIcon from '@mui/icons-material/DeleteOutlineOutlined';
import MeetingRoomOutlinedIcon from '@mui/icons-material/MeetingRoomOutlined';

import {
  useGetClinicRoomsQuery,
  useDeleteRoomMutation,
} from '../../features/api/apiSlice';
import ClinicSubViewHeader from './ClinicSubViewHeader';
import RoomModal from './RoomModal';

const PRIMARY = '#3525CD';
const TEXT_PRIMARY = '#151C22';
const TEXT_MUTED = '#64748B';
const BORDER = '#E2E8F0';
const DANGER = '#DC2626';

const PAGE_SIZE = 6;

const ClinicRoomsList = () => {
  const { id } = useParams();
  const clinicId = Number(id);
  const [page, setPage] = useState(1);

  const { data, isLoading, isError, isFetching } = useGetClinicRoomsQuery(
    { clinicId, page, limit: PAGE_SIZE },
    { skip: !Number.isFinite(clinicId) },
  );

  const clinic = data?.clinic;
  const items = data?.items || [];
  const meta = data?.meta || { total: 0, totalPages: 1 };

  // Modal + confirm + toast state. Mirrors the pattern used on the
  // main Clinics grid so the page-level component remains the single
  // owner of the workflow state and the row stays presentational.
  const [modal, setModal] = useState({ open: false, mode: 'create', room: null });
  const [confirmDelete, setConfirmDelete] = useState(null); // room | null
  const [toast, setToast] = useState({ open: false, message: '', severity: 'success' });
  const [deleteRoom, { isLoading: isDeleting }] = useDeleteRoomMutation();

  const openCreate = () => setModal({ open: true, mode: 'create', room: null });
  const openEdit = (room) => setModal({ open: true, mode: 'edit', room });
  const closeModal = () => setModal((m) => ({ ...m, open: false }));

  const onConfirmDelete = async () => {
    if (!confirmDelete) return;
    try {
      await deleteRoom({ clinicId, roomId: confirmDelete.id }).unwrap();
      setToast({
        open: true,
        message: `Кабінет «${confirmDelete.name || confirmDelete.id}» видалено`,
        severity: 'success',
      });
      setConfirmDelete(null);
    } catch (err) {
      // Backend rejects when doctors are still assigned — surface the
      // exact reason verbatim so the admin can act on it.
      const msg = err?.data?.message || 'Не вдалося видалити кабінет.';
      setToast({
        open: true,
        message: Array.isArray(msg) ? msg.join('; ') : String(msg),
        severity: 'error',
      });
      setConfirmDelete(null);
    }
  };

  return (
    <Box sx={{ p: { xs: 2, md: 4 } }}>
      <Paper
        elevation={0}
        sx={{ borderRadius: 1, p: { xs: 3, md: 4 }, border: `1px solid ${BORDER}` }}
      >
        <ClinicSubViewHeader clinic={clinic} pillLabel="КАБІНЕТИ ФІЛІЇ" />

        {/* Counter + primary button banner. Centering is unconditional
            so the text baseline matches the rounded button regardless
            of viewport size. */}
        <Stack
          direction={{ xs: 'column', sm: 'row' }}
          spacing={2}
          alignItems="center"
          justifyContent="space-between"
          sx={{ mb: 2 }}
        >
          <Typography sx={{ color: TEXT_PRIMARY, fontWeight: 600 }}>
            Всього кабінетів:{' '}
            <Box component="span" sx={{ color: PRIMARY, fontWeight: 800 }}>
              {meta.total}
            </Box>
          </Typography>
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
              py: 1.2,
              '&:hover': { bgcolor: '#2C1FB0' },
            }}
          >
            Додати кабінет
          </Button>
        </Stack>

        {isLoading && (
          <Box sx={{ display: 'flex', justifyContent: 'center', py: 6 }}>
            <CircularProgress />
          </Box>
        )}
        {isError && <Typography sx={{ color: DANGER }}>Не вдалося завантажити кабінети.</Typography>}

        {!isLoading && !isError && (
          <Stack spacing={1.5} sx={{ opacity: isFetching ? 0.7 : 1 }}>
            {items.map((r) => (
              <RoomRow
                key={r.id}
                room={r}
                onEdit={() => openEdit(r)}
                onDelete={() => setConfirmDelete(r)}
              />
            ))}
            {items.length === 0 && (
              <Typography sx={{ color: TEXT_MUTED, py: 4, textAlign: 'center' }}>
                У цій філії ще немає кабінетів.
              </Typography>
            )}
          </Stack>
        )}

        {meta.totalPages > 1 && (
          <Box sx={{ display: 'flex', justifyContent: 'center', mt: 3 }}>
            <Pagination
              count={meta.totalPages}
              page={page}
              onChange={(_, p) => setPage(p)}
              shape="rounded"
              sx={{
                '& .Mui-selected': { bgcolor: `${PRIMARY} !important`, color: '#fff !important' },
              }}
            />
          </Box>
        )}
      </Paper>

      {/* Create / Edit modal — the same component handles both modes
          via the `mode` prop (mirrors `ClinicModal`). */}
      <RoomModal
        open={modal.open}
        mode={modal.mode}
        clinicId={clinicId}
        room={modal.room}
        onClose={closeModal}
        onSaved={(message) => setToast({ open: true, message, severity: 'success' })}
      />

      {/* Confirm-delete dialog. Backend conflict (doctors still in
          this room) is surfaced via the toast below, not inline. */}
      <Dialog
        open={Boolean(confirmDelete)}
        onClose={isDeleting ? undefined : () => setConfirmDelete(null)}
        PaperProps={{ sx: { borderRadius: 3 } }}
      >
        <DialogTitle sx={{ fontWeight: 800 }}>Видалити кабінет?</DialogTitle>
        <DialogContent>
          <DialogContentText>
            Ви впевнені, що хочете видалити кабінет «<b>{confirmDelete?.name}</b>»? Цю дію неможливо скасувати.
          </DialogContentText>
        </DialogContent>
        <DialogActions sx={{ p: 2 }}>
          <Button
            onClick={() => setConfirmDelete(null)}
            disabled={isDeleting}
            sx={{ color: PRIMARY, textTransform: 'none', fontWeight: 700 }}
          >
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

      <Snackbar
        open={toast.open}
        autoHideDuration={6000}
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

const RoomRow = ({ room, onEdit, onDelete }) => (
  <Stack
    direction="row"
    alignItems="center"
    spacing={2}
    sx={{
      bgcolor: '#F1F5FF',
      borderRadius: 3,
      px: 2,
      py: 1.5,
    }}
  >
    <Avatar sx={{ bgcolor: '#fff', color: PRIMARY }}>
      <MeetingRoomOutlinedIcon />
    </Avatar>
    <Box sx={{ flex: 1 }}>
      <Typography sx={{ fontWeight: 700, color: TEXT_PRIMARY }}>
        {room.name || 'Кабінет'}
      </Typography>
      <Typography sx={{ color: TEXT_MUTED, fontSize: 13 }}>
        Поверх: {room.floor ?? '—'}
      </Typography>
    </Box>
    <IconButton onClick={onEdit} sx={{ color: PRIMARY }}>
      <EditOutlinedIcon />
    </IconButton>
    <IconButton onClick={onDelete} sx={{ color: DANGER }}>
      <DeleteOutlineOutlinedIcon />
    </IconButton>
  </Stack>
);

export default ClinicRoomsList;
