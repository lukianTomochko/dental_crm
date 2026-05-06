import React, { useState } from 'react';
import { Alert, Box, CircularProgress, FormControl, Grid, MenuItem, Select } from '@mui/material';
import EventBusyOutlinedIcon from '@mui/icons-material/EventBusyOutlined';
import TrendingDownOutlinedIcon from '@mui/icons-material/TrendingDownOutlined';
import HourglassEmptyOutlinedIcon from '@mui/icons-material/HourglassEmptyOutlined';
import LocalHospitalOutlinedIcon from '@mui/icons-material/LocalHospitalOutlined';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ComposedChart,
  Legend,
  Line,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip as RechartsTooltip,
  XAxis,
  YAxis,
} from 'recharts';

import { useGetCancellationsAnalyticsQuery } from '../../features/api/apiSlice';
import {
  ACCENT,
  BORDER,
  ChartCard,
  DANGER,
  DONUT_COLORS,
  EmptyChart,
  KpiCard,
  PRIMARY,
  SUCCESS,
  TEXT_MUTED,
  TEXT_PRIMARY,
  formatInt,
  formatRatio,
} from './dashboardChrome';

const GRANULARITIES = [
  { value: 'day', label: 'День' },
  { value: 'week', label: 'Тиждень' },
  { value: 'month', label: 'Місяць' },
  { value: 'year', label: 'Рік' },
];

/**
 * Dashboard A — Premium Cancellations Analytics (DWH Fact 1).
 *
 * Layout (top → bottom):
 *   Row 1 — 4 KPI cards (in a Grid row)
 *   Row 2 — Time-series  (full-width, no Grid)
 *   Row 3 — Donut        (full-width, no Grid)
 *   Row 4 — Top-5 bar    (full-width, no Grid)
 */
const CancellationsDashboard = ({ filters }) => {
  const [granularity, setGranularity] = useState(filters.granularity || 'month');
  const activeFilters = { ...filters, granularity };
  const { data, isLoading, isFetching, error } = useGetCancellationsAnalyticsQuery(activeFilters);

  if (isLoading) {
    return (
      <Box sx={{ display: 'flex', justifyContent: 'center', py: 10 }}>
        <CircularProgress size={48} />
      </Box>
    );
  }
  if (error) {
    return (
      <Alert severity="error" sx={{ borderRadius: 2 }}>
        Не вдалося завантажити аналітику скасувань:{' '}
        {String(error?.data?.message || error?.error || 'невідома помилка')}.
      </Alert>
    );
  }

  const fade = { opacity: isFetching ? 0.65 : 1, transition: 'opacity 0.25s' };

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3, ...fade }}>
      {/* ── Health warning ─────────────────────────────────────────── */}
      {data?.health?.notes?.length > 0 && (
        <Alert severity="warning" sx={{ borderRadius: 2 }}>
          Деякі секції недоступні: {data.health.notes.join('; ')}.
        </Alert>
      )}

      {/* ── KPI cards (share a single Grid row) ────────────────────── */}
      <Grid container spacing={3}>
        <KpiCard
          icon={<EventBusyOutlinedIcon />}
          label="Усього скасувань"
          value={formatInt(data?.kpis?.totalCancellations)}
          color={DANGER}
        />
        <KpiCard
          icon={<TrendingDownOutlinedIcon />}
          label="Середній вплив"
          value={formatRatio(data?.kpis?.avgCancellationImpact)}
          color={ACCENT}
          suffix="імпакт"
        />
        <KpiCard
          icon={<HourglassEmptyOutlinedIcon />}
          label="Середній показник простою"
          value={formatRatio(data?.kpis?.avgIdleScore)}
          color={PRIMARY}
        />
        <KpiCard
          icon={<LocalHospitalOutlinedIcon />}
          label="Залучено клінік"
          value={formatInt(data?.kpis?.affectedClinics)}
          color={SUCCESS}
        />
      </Grid>

      {/* ── Time series ────────────────────────────────────────────── */}
      <ChartCard
        title="Динаміка скасувань"
        subtitle="бар = кількість · лінія = середній вплив"
        height={430}
        headerRight={
          <FormControl size="small" variant="outlined">
            <Select
              value={granularity}
              onChange={(e) => setGranularity(e.target.value)}
              sx={{
                fontSize: 12,
                fontWeight: 600,
                color: TEXT_MUTED,
                '.MuiOutlinedInput-notchedOutline': { border: `1px solid ${BORDER}` },
                '&:hover .MuiOutlinedInput-notchedOutline': { borderColor: PRIMARY },
                '&.Mui-focused .MuiOutlinedInput-notchedOutline': { borderColor: PRIMARY },
                '.MuiSelect-select': { py: '4px', pl: '10px', pr: '28px' },
              }}
            >
              {GRANULARITIES.map((g) => (
                <MenuItem key={g.value} value={g.value} sx={{ fontSize: 13 }}>
                  {g.label}
                </MenuItem>
              ))}
            </Select>
          </FormControl>
        }
      >
        {(data?.timeSeries || []).length === 0 ? (
          <EmptyChart message="Немає даних у заданому діапазоні дат" height={350} />
        ) : (
          <ResponsiveContainer width="100%" height={350}>
            <ComposedChart
              data={data.timeSeries}
              margin={{ top: 16, right: 40, left: 8, bottom: 8 }}
            >
              <CartesianGrid strokeDasharray="3 3" stroke="#E5E7EB" vertical={false} />
              <XAxis
                dataKey="bucketLabel"
                tick={{ fill: TEXT_MUTED, fontSize: 12 }}
                axisLine={false}
                tickLine={false}
              />
              <YAxis
                yAxisId="left"
                tick={{ fill: TEXT_MUTED, fontSize: 12 }}
                axisLine={false}
                tickLine={false}
                allowDecimals={false}
                width={48}
              />
              <YAxis
                yAxisId="right"
                orientation="right"
                tick={{ fill: TEXT_MUTED, fontSize: 12 }}
                axisLine={false}
                tickLine={false}
                domain={[0, 'auto']}
                width={56}
              />
              <RechartsTooltip
                contentStyle={{
                  borderRadius: 4,
                  border: `1px solid ${BORDER}`,
                  boxShadow: '0 4px 12px rgb(0 0 0 / .08)',
                }}
                formatter={(v, name) =>
                  name === 'avgImpact'
                    ? [formatRatio(v), 'Сер. вплив']
                    : [formatInt(v), 'Скасування']
                }
              />
              <Legend
                wrapperStyle={{ fontSize: 13, paddingTop: 8 }}
                formatter={(v) =>
                  v === 'cancellations' ? 'Скасування' : 'Сер. вплив'
                }
              />
              <Bar
                yAxisId="left"
                dataKey="cancellations"
                fill={DANGER}
                radius={[5, 5, 0, 0]}
                maxBarSize={48}
              />
              <Line
                yAxisId="right"
                type="monotone"
                dataKey="avgImpact"
                stroke={ACCENT}
                strokeWidth={2.5}
                dot={{ r: 4, fill: ACCENT, strokeWidth: 0 }}
                activeDot={{ r: 6 }}
              />
            </ComposedChart>
          </ResponsiveContainer>
        )}
      </ChartCard>

      {/* ── Donut by clinic ────────────────────────────────────────── */}
      <ChartCard
        title="Скасування за клінікою"
        subtitle="Частка подій по кожній клініці"
        height={420}
      >
        {(data?.byClinic || []).length === 0 ? (
          <EmptyChart message="Немає даних" height={350} />
        ) : (
          <ResponsiveContainer width="100%" height={350}>
            <PieChart>
              <Pie
                data={data.byClinic}
                dataKey="total"
                nameKey="clinicName"
                cx="50%"
                cy="48%"
                innerRadius={70}
                outerRadius={110}
                paddingAngle={2}
              >
                {data.byClinic.map((_, i) => (
                  <Cell key={i} fill={DONUT_COLORS[i % DONUT_COLORS.length]} />
                ))}
              </Pie>
              <RechartsTooltip
                formatter={(v, _n, item) => [
                  `${formatInt(v)} скасувань · сер. вплив: ${formatRatio(
                    item?.payload?.average,
                  )}`,
                  item?.payload?.clinicName || '',
                ]}
                contentStyle={{
                  borderRadius: 10,
                  border: `1px solid ${BORDER}`,
                  boxShadow: '0 4px 12px rgb(0 0 0 / .08)',
                }}
              />
              <Legend
                layout="vertical"
                align="right"
                verticalAlign="middle"
                wrapperStyle={{ fontSize: 12, paddingLeft: 16 }}
              />
            </PieChart>
          </ResponsiveContainer>
        )}
      </ChartCard>

      {/* ── Top-5 procedures horizontal bar ───────────────────────── */}
      <ChartCard
        title="Топ-5 преміум-процедур"
        subtitle="Обсяг скасувань · реагує на всі активні фільтри"
        height={420}
      >
        {(data?.topProcedures || []).length === 0 ? (
          <EmptyChart message="Немає даних" height={350} />
        ) : (
          <ResponsiveContainer width="100%" height={350}>
            <BarChart
              layout="vertical"
              data={data.topProcedures}
              margin={{ top: 8, right: 32, left: 8, bottom: 8 }}
            >
              <CartesianGrid
                strokeDasharray="3 3"
                stroke="#E5E7EB"
                horizontal={false}
              />
              <XAxis
                type="number"
                tick={{ fill: TEXT_MUTED, fontSize: 12 }}
                axisLine={false}
                tickLine={false}
                allowDecimals={false}
              />
              <YAxis
                type="category"
                dataKey="procedureName"
                tick={{ fill: TEXT_PRIMARY, fontSize: 12, fontWeight: 600 }}
                axisLine={false}
                tickLine={false}
                width={190}
              />
              <RechartsTooltip
                formatter={(v) => [`${formatInt(v)} скасувань`, 'Кількість']}
                contentStyle={{
                  borderRadius: 10,
                  border: `1px solid ${BORDER}`,
                  boxShadow: '0 4px 12px rgb(0 0 0 / .08)',
                }}
              />
              <Bar
                dataKey="cancellations"
                fill={DANGER}
                radius={[0, 7, 7, 0]}
                maxBarSize={40}
              />
            </BarChart>
          </ResponsiveContainer>
        )}
      </ChartCard>
    </Box>
  );
};

function labelForGranularity(g) {
  return { day: 'день', week: 'тиждень', month: 'місяць', year: 'рік' }[g || 'month'];
}

export default CancellationsDashboard;
