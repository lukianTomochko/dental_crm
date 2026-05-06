import React, { useMemo, useState } from 'react';
import {
  Alert,
  Backdrop,
  Box,
  Button,
  CircularProgress,
  Snackbar,
  Stack,
  Tab,
  Tabs,
  Tooltip,
  Typography,
} from '@mui/material';
import RefreshIcon from '@mui/icons-material/Refresh';
import CloudSyncIcon from '@mui/icons-material/CloudSync';

import {
  useGetAnalyticsFilterOptionsQuery,
  useGetEtlStatusQuery,
  useRunEtlMutation,
} from '../../features/api/apiSlice';
import FilterBar from './FilterBar';
import CancellationsDashboard from './CancellationsDashboard';
import SupplyDashboard, { SUPPLY_GRANULARITIES } from './SupplyDashboard';
import { TEXT_MUTED, TEXT_PRIMARY } from './dashboardChrome';

const AnalyticsDashboard = () => {
  const [tab, setTab] = useState('cancellations');
  const [filters, setFilters] = useState(() => defaultFilters());

  const { data: options } = useGetAnalyticsFilterOptionsQuery();
  const { data: etlStatus, refetch: refetchStatus } = useGetEtlStatusQuery();
  const [runEtl, runEtlState] = useRunEtlMutation();
  const [snack, setSnack] = useState(null);


  const handleTabChange = (_, v) => {
    if (v === 'supply' && (filters.granularity === 'day' || filters.granularity === 'week')) {
      setFilters((prev) => ({ ...prev, granularity: 'month' }));
    }
    setTab(v);
  };

  const handleFilterChange = (patch) => {
    setFilters((prev) => ({ ...prev, ...patch }));
  };

  // Pass only the keys relevant to each backend so the cache key
  // doesn't churn from unrelated filters. The backend ignores
  // unknown keys anyway, but slimming the URL keeps DevTools tidy.
  const cancellationsFilters = useMemo(
    () => pickKeys(filters, [
      'startDate',
      'endDate',
      'granularity',
      'clinicId',
      'doctorSpecializationName',
      'procedureCategoryName',
    ]),
    [filters],
  );
  const supplyFilters = useMemo(
    () => pickKeys(filters, [
      'startDate',
      'endDate',
      'granularity',
      'clinicId',
      'cityId',
      'materialCategoryId',
    ]),
    [filters],
  );

  return (
    <Box
      sx={{
        // Full-width layout — no maxWidth cap. The MainLayout shell
        // already constrains side gutters via its sidebar.
        width: '100%',
        maxWidth: 'none',
        p: 3,
        bgcolor: '#F8FAFC',
        minHeight: '100%',
      }}
    >
      {/* Header + ETL toolbar */}
      <Stack
        direction={{ xs: 'column', md: 'row' }}
        justifyContent="space-between"
        alignItems={{ xs: 'flex-start', md: 'flex-end' }}
        spacing={1.5}
        sx={{ mb: 2 }}
      >
        <Stack spacing={0.5}>
          <Typography sx={{ fontSize: 26, fontWeight: 800, color: TEXT_PRIMARY }}>
            Аналітика
          </Typography>
          <Typography sx={{ fontSize: 14, color: TEXT_MUTED }}>
            Дашборди для сховища (DWH).
          </Typography>
        </Stack>

        <Stack direction="row" spacing={1.5} alignItems="center">
          <Stack alignItems="flex-end" spacing={0}>
            <Typography sx={{ fontSize: 11, color: TEXT_MUTED, fontWeight: 700, textTransform: 'uppercase' }}>
              Останнє оновлення
            </Typography>
            <Typography sx={{ fontSize: 13, fontWeight: 600, color: TEXT_PRIMARY }}>
              {formatLastUpdated(etlStatus?.lastUpdatedAt)}
            </Typography>
          </Stack>
          <Tooltip title="Запустити повний ETL: EXEC [dbo].[sp_RunFullETL]" arrow>
            {/* `<span>` wrapper lets the Tooltip work even when the
                Button is disabled during the run. */}
            <span>
              <Button
                variant="contained"
                startIcon={runEtlState.isLoading ? <CircularProgress size={16} color="inherit" /> : <CloudSyncIcon />}
                onClick={async () => {
                  try {
                    await runEtl().unwrap();
                    setSnack({ severity: 'success', message: 'ETL завершено успішно' });
                    refetchStatus();
                  } catch (err) {
                    setSnack({
                      severity: 'error',
                      message:
                        err?.data?.message ||
                        err?.error ||
                        'Не вдалося запустити ETL',
                    });
                  }
                }}
                disabled={runEtlState.isLoading}
                sx={{
                  textTransform: 'none',
                  fontWeight: 700,
                  bgcolor: '#3525CD',
                  '&:hover': { bgcolor: '#2C1FB0' },
                }}
              >
                {runEtlState.isLoading ? 'Оновлюємо…' : 'Оновити дані'}
              </Button>
            </span>
          </Tooltip>
        </Stack>
      </Stack>

      {/* Full-page overlay during ETL — keeps the user from
          mutating filters mid-run (which would race against the
          DWH being repopulated). */}
      <Backdrop
        open={runEtlState.isLoading}
        sx={{ zIndex: (t) => t.zIndex.modal + 1, color: '#fff', flexDirection: 'column', gap: 2 }}
      >
        <CircularProgress color="inherit" />
        <Typography sx={{ fontWeight: 700 }}>Виконується ETL — це може зайняти кілька хвилин</Typography>
      </Backdrop>

      <Snackbar
        open={Boolean(snack)}
        autoHideDuration={5000}
        onClose={() => setSnack(null)}
        anchorOrigin={{ vertical: 'bottom', horizontal: 'right' }}
      >
        {snack ? (
          <Alert severity={snack.severity} variant="filled" onClose={() => setSnack(null)}>
            {snack.message}
          </Alert>
        ) : undefined}
      </Snackbar>

      {/* Tabs */}
      <Box
        sx={{
          bgcolor: '#fff',
          borderRadius: 2,
          border: '1px solid #E5E7EB',
          mb: 2,
          px: 1,
        }}
      >
        <Tabs
          value={tab}
          onChange={handleTabChange}
          textColor="primary"
          indicatorColor="primary"
          sx={{ '& .MuiTab-root': { textTransform: 'none', fontWeight: 700, fontSize: 14 } }}
        >
          <Tab value="cancellations" label="A · Скасування преміум-візитів" />
          <Tab value="supply" label="B · Постачання та бюджети" />
        </Tabs>
      </Box>

      {/* Filter bar — same component, different dimensions. */}
      <FilterBar
        dimensions={tab}
        filters={filters}
        options={options}
        onChange={handleFilterChange}
        granularityOptions={tab === 'supply' ? SUPPLY_GRANULARITIES : undefined}
      />

      {/* Active dashboard */}
      {tab === 'cancellations' ? (
        <CancellationsDashboard filters={cancellationsFilters} />
      ) : (
        <SupplyDashboard filters={supplyFilters} />
      )}
    </Box>
  );
};

// Defaults: last 12 months, monthly granularity. The backend is
// happy without any filters too — all parts of the WHERE clause
// are optional — but starting with a sane window makes the first
// render meaningful.
function defaultFilters() {
  const now = new Date();
  const start = new Date(now.getFullYear(), now.getMonth() - 11, 1);
  const iso = (d) =>
    `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  return {
    startDate: iso(start),
    endDate: iso(new Date(now.getFullYear(), now.getMonth() + 1, 1)), // exclusive
    granularity: 'month',
    clinicId: null,
    cityId: null,
    materialCategoryId: null,
    doctorSpecializationName: null,
    procedureCategoryName: null,
  };
}

/**
 * Format an ISO timestamp as a Ukrainian date+time, with a friendly
 * fallback. We render `—` when the backend has no timestamp yet
 * (fresh deploy / no SCD Type 2 columns).
 */
function formatLastUpdated(iso) {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  // Subtract 3 hours to correct for server-side UTC offset
  const adjusted = new Date(d.getTime() - 3 * 60 * 60 * 1000);
  return adjusted.toLocaleString('uk-UA', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

function pickKeys(obj, keys) {
  const out = {};
  for (const k of keys) {
    const v = obj[k];
    if (v != null && v !== '') out[k] = v;
  }
  return out;
}

export default AnalyticsDashboard;
