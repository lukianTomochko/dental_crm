import React, { useEffect, useMemo, useState } from 'react';
import { useSelector } from 'react-redux';
import {
  Alert,
  Autocomplete,
  Box,
  Button,
  CircularProgress,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  IconButton,
  MenuItem,
  Stack,
  TextField,
  Typography,
} from '@mui/material';
import CloseIcon from '@mui/icons-material/Close';
import PersonAddAlt1OutlinedIcon from '@mui/icons-material/PersonAddAlt1Outlined';

import {
  useGetAssignableUsersQuery,
  useGetRoomsQuery,
  useAssignUserToClinicMutation,
} from '../../features/api/apiSlice';

// Pretty Ukrainian role labels — mirrors `ClinicStaffList` so the
// dropdown reads the same as the rows on the parent page.
const ROLE_LABELS = {
  Doctor: 'Лікар',
  Admin: 'Адміністратор',
  SystemAdmin: 'Системний адміністратор',
  SupplyManager: 'Менеджер постачання',
};
const roleLabel = (r) => ROLE_LABELS[r] || r || '—';

const PRIMARY = '#3525CD';
const TEXT_PRIMARY = '#151C22';
const TEXT_MUTED = '#64748B';
const DANGER = '#DC2626';

/**
 * AssignStaffModal — picks an *existing* unassigned Firestore user and
 * binds them to `clinicId`. For doctors, an additional Room dropdown
 * appears (mandatory, scoped to this clinic). The backend
 * (`POST /clinics/:id/assign-staff`) does the final validation; any
 * failure message is surfaced verbatim in the inline error banner.
 */
const AssignStaffModal = ({ open, onClose, clinicId, onAssigned }) => {
  // ---------------- form state ----------------
  const [selectedUser, setSelectedUser] = useState(null);
  const [search, setSearch] = useState('');
  const [roleFilter, setRoleFilter] = useState('');
  const [roomId, setRoomId] = useState('');
  const [errorMsg, setErrorMsg] = useState('');

  // Reset on (re-)open so the previous selection doesn't leak.
  useEffect(() => {
    if (open) {
      setSelectedUser(null);
      setSearch('');
      setRoleFilter('');
      setRoomId('');
      setErrorMsg('');
    }
  }, [open]);

  // ---------------- data ----------------
  // Server-side filter by role keeps the list short for large
  // organisations; the typed search is also forwarded so the backend
  // can do the substring match against fullName/login/phone.
  // Fetch ALL users except those already in this clinic. The backend
  // tags each row with `currentClinicId` / `currentClinicName` so the
  // dropdown can show "(Current: <branch>)" for transfers and the
  // submit handler can warn before reassigning.
  const {
    data: usersData,
    isFetching: isUsersLoading,
  } = useGetAssignableUsersQuery(
    {
      search,
      role: roleFilter || undefined,
      excludeClinicId: clinicId,
    },
    { skip: !open || !Number.isFinite(clinicId) },
  );
  // Belt-and-suspenders: even though the backend already drops the
  // caller's row from the response, we filter again here so a stale
  // cached payload (e.g. after the same admin viewed a sibling
  // clinic) can't surface their own account.
  const currentUid = useSelector((state) => state?.auth?.user?.uid) || null;
  const userOptions = useMemo(
    () =>
      (usersData?.items || []).filter((u) =>
        currentUid ? u.uid !== currentUid : true,
      ),
    [usersData, currentUid],
  );

  // Pulled out so the warning banner + the submit-button label can
  // both react without recomputing the predicate twice.
  const isTransfer =
    selectedUser != null && selectedUser.currentClinicId != null;

  const isDoctor = selectedUser?.role === 'Doctor';

  // Rooms for this clinic — only fetched when a doctor is selected,
  // matching the architectural guard in the spec.
  const { data: rooms = [], isFetching: isRoomsLoading } = useGetRoomsQuery(
    clinicId,
    { skip: !open || !isDoctor || !Number.isFinite(clinicId) },
  );

  // Wipe a previously-picked roomId if the user switches to a
  // non-Doctor candidate so the payload stays clean.
  useEffect(() => {
    if (!isDoctor) setRoomId('');
  }, [isDoctor]);

  // ---------------- submit ----------------
  const [assignUserToClinic, { isLoading: isAssigning }] =
    useAssignUserToClinicMutation();

  const canSubmit = useMemo(() => {
    if (!selectedUser) return false;
    if (isDoctor && !roomId) return false;
    return true;
  }, [selectedUser, isDoctor, roomId]);

  const handleSubmit = async () => {
    if (!canSubmit) return;
    setErrorMsg('');
    try {
      const res = await assignUserToClinic({
        clinicId,
        userId: selectedUser.uid,
        roomId: isDoctor ? Number(roomId) : null,
      }).unwrap();
      onAssigned?.({ ...selectedUser, ...res });
      onClose?.();
    } catch (err) {
      // The backend surfaces the conflict reason verbatim
      // (e.g. "Користувача вже привʼязано до іншої клініки").
      const msg =
        err?.data?.message ||
        err?.error ||
        'Не вдалося призначити працівника. Спробуйте ще раз.';
      setErrorMsg(Array.isArray(msg) ? msg.join('; ') : String(msg));
    }
  };

  return (
    <Dialog
      open={open}
      onClose={isAssigning ? undefined : onClose}
      maxWidth="sm"
      fullWidth
      PaperProps={{ sx: { borderRadius: 3 } }}
    >
      <DialogTitle
        sx={{
          fontWeight: 800,
          color: TEXT_PRIMARY,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
        }}
      >
        <Stack direction="row" alignItems="center" spacing={1.5}>
          <PersonAddAlt1OutlinedIcon sx={{ color: PRIMARY }} />
          <span>Додати працівника до філії</span>
        </Stack>
        <IconButton onClick={onClose} disabled={isAssigning} size="small">
          <CloseIcon />
        </IconButton>
      </DialogTitle>

      <DialogContent dividers sx={{ pt: 3 }}>
        <Stack spacing={2.5}>
          <Typography sx={{ color: TEXT_MUTED, fontSize: 14 }}>
            Оберіть будь-якого користувача системи. Якщо він вже
            привʼязаний до іншої філії, відбудеться переведення. Для
            лікарів обовʼязково оберіть кабінет цієї клініки.
          </Typography>

          {/* Optional role pre-filter — narrows down the dropdown to
              one role at a time, useful in big systems. */}
          <TextField
            select
            size="small"
            label="Фільтр за роллю"
            value={roleFilter}
            onChange={(e) => setRoleFilter(e.target.value)}
            fullWidth
          >
            <MenuItem value="">Усі ролі</MenuItem>
            {Object.keys(ROLE_LABELS).map((r) => (
              <MenuItem key={r} value={r}>
                {roleLabel(r)}
              </MenuItem>
            ))}
          </TextField>

          {/* Searchable user dropdown. We forward the typed query to
              the backend (debounced via Autocomplete's onInputChange
              + the natural HTTP latency) instead of pre-fetching the
              entire user table. */}
          <Autocomplete
            options={userOptions}
            value={selectedUser}
            onChange={(_, v) => setSelectedUser(v)}
            inputValue={search}
            onInputChange={(_, v, reason) => {
              if (reason === 'reset' && selectedUser) return;
              setSearch(v);
            }}
            // Label includes the current clinic name when present so
            // the admin sees they're pulling the user out of another
            // branch — matches the requested
            // "Dr. Smith (Current: Dental Center Kyiv)" pattern.
            getOptionLabel={(o) => {
              if (!o) return '';
              const base = `${o.fullName} (${roleLabel(o.role)})`;
              return o.currentClinicName
                ? `${base} — поточна філія: ${o.currentClinicName}`
                : base;
            }}
            isOptionEqualToValue={(a, b) => a?.uid === b?.uid}
            loading={isUsersLoading}
            noOptionsText={
              isUsersLoading ? 'Завантаження…' : 'Немає підходящих користувачів'
            }
            renderOption={(props, option) => (
              <li {...props} key={option.uid}>
                <Box sx={{ width: '100%' }}>
                  <Typography sx={{ fontWeight: 700, color: TEXT_PRIMARY }}>
                    {option.fullName || '—'}
                  </Typography>
                  <Typography sx={{ fontSize: 12, color: TEXT_MUTED }}>
                    {roleLabel(option.role)} · {option.phone || option.login || ''}
                  </Typography>
                  {option.currentClinicName ? (
                    <Typography
                      sx={{
                        fontSize: 12,
                        color: '#B45309',
                        fontWeight: 600,
                        mt: 0.25,
                      }}
                    >
                      Поточна філія: {option.currentClinicName}
                    </Typography>
                  ) : (
                    <Typography
                      sx={{ fontSize: 12, color: '#16A34A', fontWeight: 600, mt: 0.25 }}
                    >
                      Не прив'язаний до жодної філії
                    </Typography>
                  )}
                </Box>
              </li>
            )}
            // IMPORTANT: spread `params` verbatim and DO NOT touch
            // `params.InputProps`. Autocomplete already injects its
            // own loading spinner via the `loading` prop above; the
            // earlier manual `InputProps.endAdornment` override
            // crashed with "Cannot read properties of undefined
            // (reading 'endAdornment')" whenever the inner state
            // re-rendered before MUI had populated `InputProps`.
            renderInput={(params) => (
              <TextField
                {...params}
                label="Користувач *"
                size="small"
                placeholder="Введіть імʼя, телефон або email"
              />
            )}
          />

          {/* Doctor-only: required Room dropdown scoped to this clinic.
              Hiding (rather than disabling) keeps the form compact
              when a non-doctor is selected. */}
          {isDoctor && (
            <TextField
              select
              size="small"
              label="Кабінет цієї клініки *"
              value={roomId}
              onChange={(e) => setRoomId(e.target.value)}
              fullWidth
              disabled={isRoomsLoading}
              helperText={
                isRoomsLoading
                  ? 'Завантаження кабінетів…'
                  : rooms.length === 0
                    ? 'У цієї клініки ще немає кабінетів — додайте кабінет на вкладці «Кабінети».'
                    : ''
              }
            >
              {rooms.map((r) => (
                <MenuItem key={r.RoomID} value={r.RoomID}>
                  Кабінет №{r.RoomNumber}
                </MenuItem>
              ))}
            </TextField>
          )}

          {/* Transfer warning. Surfacing this *before* submit lets the
              admin abort if they grabbed the wrong user, instead of
              hitting the backend's bookings guard mid-transaction. */}
          {isTransfer && (
            <Alert severity="warning" sx={{ borderRadius: 2 }}>
              Ви переводите «<b>{selectedUser?.fullName}</b>» з
              «<b>{selectedUser?.currentClinicName || '—'}</b>». Для
              лікарів: буде скинуто їхній графік, а переведення буде
              заблоковано за наявності активних або майбутніх прийомів
              у поточній філії.
            </Alert>
          )}

          {errorMsg && (
            <Alert
              severity="error"
              onClose={() => setErrorMsg('')}
              sx={{ borderRadius: 2 }}
            >
              {errorMsg}
            </Alert>
          )}
        </Stack>
      </DialogContent>

      <DialogActions sx={{ p: 2 }}>
        <Button
          onClick={onClose}
          disabled={isAssigning}
          sx={{ color: TEXT_MUTED, textTransform: 'none', fontWeight: 700 }}
        >
          Скасувати
        </Button>
        <Button
          onClick={handleSubmit}
          disabled={!canSubmit || isAssigning}
          startIcon={
            isAssigning ? (
              <CircularProgress size={16} sx={{ color: '#fff' }} />
            ) : (
              <PersonAddAlt1OutlinedIcon />
            )
          }
          sx={{
            bgcolor: PRIMARY,
            color: '#fff',
            borderRadius: '999px',
            textTransform: 'none',
            fontWeight: 700,
            px: 3,
            '&:hover': { bgcolor: '#2C1FB0' },
            '&.Mui-disabled': { bgcolor: PRIMARY, color: '#fff', opacity: 0.5 },
          }}
        >
          {isTransfer ? 'Перевести до філії' : 'Додати до філії'}
        </Button>
      </DialogActions>
    </Dialog>
  );
};

export default AssignStaffModal;
