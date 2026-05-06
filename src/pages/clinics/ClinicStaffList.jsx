import React, { useState } from 'react';
import { useParams } from 'react-router-dom';
import {
  Alert,
  Box,
  Button,
  CircularProgress,
  Dialog,
  DialogActions,
  DialogContent,
  DialogContentText,
  DialogTitle,
  FormControl,
  IconButton,
  InputLabel,
  MenuItem,
  Pagination,
  Paper,
  Select,
  Snackbar,
  Stack,
  Typography,
} from '@mui/material';
import PersonAddAlt1OutlinedIcon from '@mui/icons-material/PersonAddAlt1Outlined';
import DeleteOutlineOutlinedIcon from '@mui/icons-material/DeleteOutlineOutlined';

import {
  useGetClinicStaffQuery,
  useUnassignStaffMutation,
} from '../../features/api/apiSlice';
import ClinicSubViewHeader from './ClinicSubViewHeader';
import AssignStaffModal from './AssignStaffModal';

// Pretty labels for the role values stored in Firestore. Anything not
// in this map falls back to the raw role string so we never silently
// drop a custom role.
const ROLE_LABELS = {
  Doctor: 'Лікар',
  Administrator: 'Адміністратор',
  Admin: 'Адміністратор',
  SystemAdmin: 'Системний адміністратор',
  SupplyManager: 'Менеджер постачання',
};
const roleLabel = (r) => ROLE_LABELS[r] || r || '—';

const PRIMARY = '#3525CD';
const TEXT_PRIMARY = '#151C22';
const TEXT_MUTED = '#64748B';
const BORDER = '#E2E8F0';
const DANGER = '#DC2626';

const PAGE_SIZE = 4;

const ClinicStaffList = () => {
  const { id } = useParams();
  const clinicId = Number(id);
  const [page, setPage] = useState(1);
  const [role, setRole] = useState(''); // '' = all roles

  const { data, isLoading, isError, isFetching } = useGetClinicStaffQuery(
    { clinicId, page, limit: PAGE_SIZE, role: role || undefined },
    { skip: !Number.isFinite(clinicId) },
  );

  const clinic = data?.clinic;
  const items = data?.items || [];
  const meta = data?.meta || { total: 0, totalPages: 1, availableRoles: [] };
  const availableRoles = meta.availableRoles || [];

  // Unassign flow state. Confirm dialog target lives here so the
  // StaffRow component stays presentational.
  const [confirmTarget, setConfirmTarget] = useState(null); // user | null
  const [toast, setToast] = useState({ open: false, message: '', severity: 'success' });
  const [unassignStaff, { isLoading: isUnassigning }] = useUnassignStaffMutation();

  // Assign-existing-employee flow. Opens `AssignStaffModal`, which
  // calls `POST /clinics/:id/assign-staff`. The mutation invalidates
  // `ClinicStaff` so the list refreshes automatically; we just need
  // to surface the success toast here.
  const [isAssignOpen, setAssignOpen] = useState(false);

  const onConfirmUnassign = async () => {
    if (!confirmTarget) return;
    try {
      await unassignStaff({ clinicId, uid: confirmTarget.id }).unwrap();
      setToast({
        open: true,
        message: `Працівника «${confirmTarget.name}» відкріплено від філії`,
        severity: 'success',
      });
      setConfirmTarget(null);
    } catch (err) {
      // Backend surfaces the conflict reason (e.g. "future
      // appointments") in `data.message` — forward it verbatim so
      // the admin can act on it.
      const msg =
        err?.data?.message || 'Не вдалося відкріпити працівника. Спробуйте ще раз.';
      setToast({
        open: true,
        message: Array.isArray(msg) ? msg.join('; ') : String(msg),
        severity: 'error',
      });
      setConfirmTarget(null);
    }
  };

  return (
    <Box sx={{ p: { xs: 2, md: 4 } }}>
      <Paper
        elevation={0}
        sx={{ borderRadius: 1, p: { xs: 3, md: 4 }, border: `1px solid ${BORDER}` }}
      >
        <ClinicSubViewHeader clinic={clinic} pillLabel="ПРАЦІВНИКИ ФІЛІЇ" />

        {/* Total + add-button banner.
            `alignItems: 'center'` (no responsive override) keeps the
            counter text and the rounded primary button on the exact
            same vertical baseline regardless of button height. */}
        <Stack
          direction={{ xs: 'column', sm: 'row' }}
          spacing={2}
          alignItems="center"
          justifyContent="space-between"
          sx={{
            bgcolor: '#F1F5FF',
            borderRadius: 3,
            p: 2,
            mb: 3,
          }}
        >
          <Typography sx={{ color: TEXT_PRIMARY, fontWeight: 600 }}>
            Всього працівників: {meta.total}
          </Typography>
          <Button
            startIcon={<PersonAddAlt1OutlinedIcon />}
            onClick={() => setAssignOpen(true)}
            disabled={!Number.isFinite(clinicId)}
            sx={{
              bgcolor: PRIMARY,
              color: '#fff',
              borderRadius: '999px',
              textTransform: 'none',
              fontWeight: 700,
              px: 3,
              py: 1.2,
              '&:hover': { bgcolor: '#2C1FB0' },
              '&.Mui-disabled': { bgcolor: PRIMARY, color: '#fff', opacity: 0.55 },
            }}
          >
            Додати працівника до цієї філії
          </Button>
        </Stack>

        {/* Role filter row. Options come from the backend
            (meta.availableRoles) so we never display a role that has
            zero employees in this clinic. */}
        <Stack direction="row" alignItems="center" spacing={2} sx={{ mb: 2 }}>
          <FormControl size="small" sx={{ minWidth: 220 }}>
            <InputLabel>Роль</InputLabel>
            <Select
              label="Роль"
              value={role}
              onChange={(e) => {
                setRole(e.target.value);
                setPage(1);
              }}
              sx={{ borderRadius: '999px', bgcolor: '#fff' }}
            >
              <MenuItem value="">Усі ролі</MenuItem>
              {availableRoles.map((r) => (
                <MenuItem key={r} value={r}>
                  {roleLabel(r)}
                </MenuItem>
              ))}
            </Select>
          </FormControl>
        </Stack>

        {isLoading && (
          <Box sx={{ display: 'flex', justifyContent: 'center', py: 6 }}>
            <CircularProgress />
          </Box>
        )}
        {isError && <Typography sx={{ color: DANGER }}>Не вдалося завантажити персонал.</Typography>}

        {!isLoading && !isError && (
          <Stack divider={<Box sx={{ borderBottom: `1px solid ${BORDER}` }} />} sx={{ opacity: isFetching ? 0.7 : 1 }}>
            {items.map((u) => (
              <StaffRow
                key={u.id}
                user={u}
                onRemove={() => setConfirmTarget(u)}
              />
            ))}
            {items.length === 0 && (
              <Typography sx={{ color: TEXT_MUTED, py: 4, textAlign: 'center' }}>
                У цій філії ще немає працівників.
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

      {/* Confirm-unassign dialog. We don't auto-close on backend error
          because the toast surfaces the message; the row is then
          re-clickable for retry after the admin resolves the conflict. */}
      <Dialog
        open={Boolean(confirmTarget)}
        onClose={isUnassigning ? undefined : () => setConfirmTarget(null)}
        PaperProps={{ sx: { borderRadius: 3 } }}
      >
        <DialogTitle sx={{ fontWeight: 800 }}>Відкріпити від філії?</DialogTitle>
        <DialogContent>
          <DialogContentText>
            Ви впевнені, що хочете відкріпити «<b>{confirmTarget?.name}</b>» від цієї філії?
            Обліковий запис не буде видалено — користувача можна буде призначити в іншу клініку.
          </DialogContentText>
        </DialogContent>
        <DialogActions sx={{ p: 2 }}>
          <Button
            onClick={() => setConfirmTarget(null)}
            disabled={isUnassigning}
            sx={{ color: PRIMARY, textTransform: 'none', fontWeight: 700 }}
          >
            Скасувати
          </Button>
          <Button
            onClick={onConfirmUnassign}
            disabled={isUnassigning}
            startIcon={isUnassigning ? <CircularProgress size={16} sx={{ color: '#fff' }} /> : null}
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
            Відкріпити
          </Button>
        </DialogActions>
      </Dialog>

      {/* Assign existing user to this clinic. Doctors additionally
          pick a Room inside the modal. Cache invalidation on the
          mutation refreshes both this list and the global SystemUsers
          pool elsewhere in the app. */}
      <AssignStaffModal
        open={isAssignOpen}
        onClose={() => setAssignOpen(false)}
        clinicId={clinicId}
        onAssigned={(u) =>
          setToast({
            open: true,
            message: `Працівника «${u?.fullName || u?.name || ''}» додано до філії`,
            severity: 'success',
          })
        }
      />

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

// Single employee row. Subtitle prefers specialization (Doctor) and
// otherwise falls back to a Ukrainian role label.
const StaffRow = ({ user, onRemove }) => {
  const subtitle = user.specialization || roleLabel(user.role);
  return (
    <Stack direction="row" alignItems="center" spacing={2} sx={{ py: 2 }}>
      <Box sx={{ flex: 1 }}>
        <Typography sx={{ color: TEXT_PRIMARY, fontWeight: 700 }}>{user.name}</Typography>
        <Typography sx={{ color: TEXT_MUTED, fontSize: 14 }}>{subtitle}</Typography>
      </Box>
      <Typography sx={{ color: TEXT_PRIMARY, fontWeight: 600, minWidth: 160, textAlign: 'right' }}>
        {user.phone || '—'}
      </Typography>
      <IconButton
        onClick={onRemove}
        sx={{
          color: DANGER,
          bgcolor: '#FEE2E2',
          '&:hover': { bgcolor: '#FECACA' },
        }}
      >
        <DeleteOutlineOutlinedIcon />
      </IconButton>
    </Stack>
  );
};

export default ClinicStaffList;
