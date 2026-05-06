import React, { useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import {
  Alert,
  Box,
  Button,
  CircularProgress,
  Paper,
  Snackbar,
  Stack,
  Switch,
  TextField,
  Typography,
} from '@mui/material';

import {
  useGetClinicScheduleQuery,
  useUpdateClinicScheduleMutation,
} from '../../features/api/apiSlice';
import ClinicSubViewHeader from './ClinicSubViewHeader';

const PRIMARY = '#3525CD';
const TEXT_PRIMARY = '#151C22';
const TEXT_MUTED = '#64748B';
const BORDER = '#E2E8F0';
const DANGER = '#DC2626';

// Editable schedule view. Local state mirrors the server payload
// (`days`) so the admin can flip toggles and tweak times freely; on
// Save we send the whole 7-day array back via
// `useUpdateClinicScheduleMutation`. The backend enforces the
// boundary rule (clinic hours must encompass all doctor shifts) and
// any conflict comes back as `data.message` which we surface verbatim.
const ClinicSchedule = () => {
  const { id } = useParams();
  const clinicId = Number(id);

  const { data, isLoading, isError } = useGetClinicScheduleQuery(clinicId, {
    skip: !Number.isFinite(clinicId),
  });

  const clinic = data?.clinic;
  const serverDays = data?.days;

  // ---- Local editable copy of the schedule ----
  // We initialize it from the server response and re-sync whenever
  // the cache is invalidated (e.g. after a successful save). Storing
  // the active flag + start/end as plain strings lets us bind the
  // <input type="time"> elements directly without parsing.
  const [days, setDays] = useState([]);
  useEffect(() => {
    if (Array.isArray(serverDays)) {
      setDays(
        serverDays.map((d) => ({
          day: d.day,
          isActive: Boolean(d.isActive),
          start: d.start || '09:00',
          end: d.end || '18:00',
        })),
      );
    }
  }, [serverDays]);

  const updateDay = (idx, patch) =>
    setDays((prev) => prev.map((d, i) => (i === idx ? { ...d, ...patch } : d)));

  // ---- Save flow ----
  const [updateSchedule, { isLoading: isSaving }] = useUpdateClinicScheduleMutation();
  const [toast, setToast] = useState({ open: false, message: '', severity: 'success' });

  const onSave = async () => {
    try {
      await updateSchedule({
        clinicId,
        days: days.map((d) => ({
          day: d.day,
          isActive: d.isActive,
          start: d.isActive ? d.start : null,
          end: d.isActive ? d.end : null,
        })),
      }).unwrap();
      setToast({ open: true, message: 'Графік збережено', severity: 'success' });
    } catch (err) {
      // The backend returns the specific conflict reason (e.g. "Dr. X
      // has a shift starting at 09:00") in `data.message`. Forward it
      // verbatim so the admin can fix the times accordingly.
      const msg = err?.data?.message || 'Не вдалося зберегти графік.';
      setToast({
        open: true,
        message: Array.isArray(msg) ? msg.join('; ') : String(msg),
        severity: 'error',
      });
    }
  };

  return (
    <Box sx={{ p: { xs: 2, md: 4 } }}>
      <Paper
        elevation={0}
        sx={{ borderRadius: 1, p: { xs: 3, md: 4 }, border: `1px solid ${BORDER}` }}
      >
        <ClinicSubViewHeader clinic={clinic} pillLabel="ГРАФІК РОБОТИ ФІЛІЇ" />

        {isLoading && (
          <Box sx={{ display: 'flex', justifyContent: 'center', py: 6 }}>
            <CircularProgress />
          </Box>
        )}
        {isError && <Typography sx={{ color: DANGER }}>Не вдалося завантажити графік.</Typography>}

        {!isLoading && !isError && (
          <Stack spacing={1.5} sx={{ mt: 2 }}>
            {days.map((d, idx) => (
              <DayRow
                key={d.day}
                day={d}
                onToggle={(checked) =>
                  updateDay(idx, {
                    isActive: checked,
                    // Restore sensible defaults when re-activating a
                    // previously inactive day so the inputs aren't empty.
                    start: checked ? d.start || '09:00' : d.start,
                    end: checked ? d.end || '18:00' : d.end,
                  })
                }
                onStartChange={(start) => updateDay(idx, { start })}
                onEndChange={(end) => updateDay(idx, { end })}
              />
            ))}
          </Stack>
        )}

        <Stack direction="row" justifyContent="flex-end" sx={{ mt: 4 }}>
          <Button
            onClick={onSave}
            disabled={isSaving || isLoading}
            startIcon={isSaving ? <CircularProgress size={16} sx={{ color: '#fff' }} /> : null}
            sx={{
              bgcolor: PRIMARY,
              color: '#fff',
              borderRadius: '999px',
              textTransform: 'none',
              fontWeight: 700,
              px: 4,
              py: 1.4,
              '&:hover': { bgcolor: '#2C1FB0' },
              '&.Mui-disabled': { bgcolor: PRIMARY, color: '#fff', opacity: 0.55 },
            }}
          >
            Зберегти розклад
          </Button>
        </Stack>
      </Paper>

      {/* Toast — success on save, error verbatim from backend on
          schedule conflicts. We use a wider Alert here because the
          conflict messages tend to be long ("Dr. X has shift…"). */}
      <Snackbar
        open={toast.open}
        autoHideDuration={7000}
        onClose={() => setToast((t) => ({ ...t, open: false }))}
        anchorOrigin={{ vertical: 'bottom', horizontal: 'right' }}
      >
        <Alert
          severity={toast.severity}
          onClose={() => setToast((t) => ({ ...t, open: false }))}
          sx={{ borderRadius: '12px', maxWidth: 520 }}
        >
          {toast.message}
        </Alert>
      </Snackbar>
    </Box>
  );
};

const DayRow = ({ day, onToggle, onStartChange, onEndChange }) => {
  const active = day.isActive;
  return (
    // `alignItems: 'center'` is now applied unconditionally (not just
    // at the `sm` breakpoint) so the day label, toggle and time inputs
    // share the same vertical centerline at every viewport size.
    <Stack
      direction={{ xs: 'column', sm: 'row' }}
      alignItems="center"
      spacing={2}
      sx={{
        bgcolor: active ? '#EEF2FF' : '#F8FAFC',
        borderRadius: 999,
        px: 3,
        py: 1.5,
        opacity: active ? 1 : 0.7,
      }}
    >
      <Stack direction="row" alignItems="center" spacing={2} sx={{ minWidth: 200 }}>
        <Typography sx={{ fontWeight: 700, color: TEXT_PRIMARY, minWidth: 80 }}>
          {day.day}
        </Typography>
        <Switch
          checked={active}
          onChange={(e) => onToggle?.(e.target.checked)}
        />
      </Stack>

      {active ? (
        <Stack direction="row" alignItems="center" spacing={1.5}>
          <TextField
            size="small"
            type="time"
            value={day.start || ''}
            onChange={(e) => onStartChange?.(e.target.value)}
            inputProps={{ step: 300 /* 5 min */ }}
            sx={{ width: 130, bgcolor: '#fff', borderRadius: 1 }}
          />
          <Typography sx={{ color: TEXT_MUTED, fontWeight: 600, lineHeight: 1 }}>—</Typography>
          <TextField
            size="small"
            type="time"
            value={day.end || ''}
            onChange={(e) => onEndChange?.(e.target.value)}
            inputProps={{ step: 300 }}
            sx={{ width: 130, bgcolor: '#fff', borderRadius: 1 }}
          />
        </Stack>
      ) : (
        <Typography sx={{ fontStyle: 'italic', color: TEXT_MUTED }}>Вихідний</Typography>
      )}
    </Stack>
  );
};

export default ClinicSchedule;
