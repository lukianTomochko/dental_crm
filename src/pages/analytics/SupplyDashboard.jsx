import React from 'react';
import {
  Alert,
  Box,
  CircularProgress,
  Grid,
  Stack,
  TableContainer,
  Typography,
} from '@mui/material';
import PaymentsOutlinedIcon from '@mui/icons-material/PaymentsOutlined';
import TrendingUpOutlinedIcon from '@mui/icons-material/TrendingUpOutlined';
import CategoryOutlinedIcon from '@mui/icons-material/CategoryOutlined';
import LocalHospitalOutlinedIcon from '@mui/icons-material/LocalHospitalOutlined';
import WarningAmberOutlinedIcon from '@mui/icons-material/WarningAmberOutlined';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip as RechartsTooltip,
  XAxis,
  YAxis,
} from 'recharts';

import { useGetSupplyAnalyticsQuery } from '../../features/api/apiSlice';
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
  formatCurrency,
  formatInt,
  formatPct,
} from './dashboardChrome';

const SUPPLY_GRANULARITIES = [
  { value: 'month', label: 'Місяць' },
  { value: 'year', label: 'Рік' },
];

/**
 * Dashboard B — Supply Logistics & Budgets (DWH Fact 2).
 *
 * Layout (top → bottom):
 *   Row 1 — 4 KPI cards   (Grid container row)
 *   Row 2 — Spend time-series  (full-width, no Grid)
 *   Row 3 — Category bar       (full-width, no Grid)
 *   Row 4 — City donut         (full-width, no Grid)
 *   Row 5 — Anomalies list     (full-width, no Grid)
 *
 * Note on granularity: the supply fact has only a MONTHLY grain
 * (`Dim_MonthSnapshot`). The FilterBar exposes only month/year options
 * via `granularityOptions`, and the service silently clamps finer
 * granularities to month anyway.
 */
const SupplyDashboard = ({ filters }) => {
  const { data, isLoading, isFetching, error } = useGetSupplyAnalyticsQuery(filters);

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
        Не вдалося завантажити аналітику постачання:{' '}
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
          icon={<PaymentsOutlinedIcon />}
          label="Загальні витрати"
          value={formatCurrency(data?.kpis?.totalSpend)}
          color={ACCENT}
          suffix="₴"
        />
        <KpiCard
          icon={<TrendingUpOutlinedIcon />}
          label="Сер. темп зростання"
          value={formatPct(data?.kpis?.avgGrowthRate)}
          color={Number(data?.kpis?.avgGrowthRate || 0) >= 0 ? DANGER : SUCCESS}
        />
        <KpiCard
          icon={<CategoryOutlinedIcon />}
          label="Категорій"
          value={formatInt(data?.kpis?.trackedCategories)}
          color={PRIMARY}
        />
        <KpiCard
          icon={<LocalHospitalOutlinedIcon />}
          label="Клінік"
          value={formatInt(data?.kpis?.trackedClinics)}
          color={SUCCESS}
        />
      </Grid>

      {/* ── Spend time-series ──────────────────────────────────────── */}
      <ChartCard
        title="Динаміка витрат"
        subtitle={`Деталізація: ${filters.granularity === 'year' ? 'рік' : 'місяць'} · сума за категоріями`}
        height={430}
      >
        {(data?.timeSeries || []).length === 0 ? (
          <EmptyChart message="Немає даних у заданому діапазоні дат" height={350} />
        ) : (
          <ResponsiveContainer width="100%" height={350}>
            <AreaChart
              data={data.timeSeries}
              margin={{ top: 16, right: 32, left: 8, bottom: 8 }}
            >
              <defs>
                <linearGradient id="supplySpendGrad" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor={ACCENT} stopOpacity={0.35} />
                  <stop offset="100%" stopColor={ACCENT} stopOpacity={0.03} />
                </linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="3 3" stroke="#E5E7EB" vertical={false} />
              <XAxis
                dataKey="bucketLabel"
                tick={{ fill: TEXT_MUTED, fontSize: 12 }}
                axisLine={false}
                tickLine={false}
              />
              <YAxis
                tick={{ fill: TEXT_MUTED, fontSize: 12 }}
                axisLine={false}
                tickLine={false}
                tickFormatter={(v) => formatCurrency(v)}
                width={72}
              />
              <RechartsTooltip
                formatter={(v) => [`${formatCurrency(v)} ₴`, 'Витрати']}
                contentStyle={{
                  borderRadius: 10,
                  border: `1px solid ${BORDER}`,
                  boxShadow: '0 4px 12px rgb(0 0 0 / .08)',
                }}
              />
              <Area
                type="monotone"
                dataKey="spend"
                stroke={ACCENT}
                strokeWidth={2.5}
                fill="url(#supplySpendGrad)"
                dot={{ r: 4, fill: ACCENT, strokeWidth: 0 }}
                activeDot={{ r: 6 }}
              />
            </AreaChart>
          </ResponsiveContainer>
        )}
      </ChartCard>

      {/* ── Category spend bar ─────────────────────────────────────── */}
      <ChartCard
        title="Витрати за категорією матеріалу"
        subtitle="Сума за обраний період + середній темп зростання"
        height={420}
      >
        {(data?.byCategory || []).length === 0 ? (
          <EmptyChart message="Немає даних" height={350} />
        ) : (
          <TableContainer sx={{ overflowX: 'auto' }}>
            <Box sx={{ minWidth: 340 }}>
              <ResponsiveContainer width="100%" height={350}>
                <BarChart
                  layout="vertical"
                  data={data.byCategory}
                  margin={{ top: 8, right: 32, left: 8, bottom: 8 }}
                >
                  <CartesianGrid strokeDasharray="3 3" stroke="#E5E7EB" horizontal={false} />
                  <XAxis
                    type="number"
                    tick={{ fill: TEXT_MUTED, fontSize: 12 }}
                    axisLine={false}
                    tickLine={false}
                    tickFormatter={(v) => formatCurrency(v)}
                  />
                  <YAxis
                    type="category"
                    dataKey="categoryName"
                    tick={{ fill: TEXT_PRIMARY, fontSize: 12, fontWeight: 600 }}
                    axisLine={false}
                    tickLine={false}
                    width={200}
                  />
                  <RechartsTooltip
                    formatter={(v, _n, item) => [
                      `${formatCurrency(v)} ₴ · ріст: ${formatPct(item?.payload?.growthRate)}`,
                      item?.payload?.categoryName || '',
                    ]}
                    contentStyle={{
                      borderRadius: 10,
                      border: `1px solid ${BORDER}`,
                      boxShadow: '0 4px 12px rgb(0 0 0 / .08)',
                    }}
                  />
                  <Bar dataKey="spend" fill={ACCENT} radius={[0, 7, 7, 0]} maxBarSize={36} />
                </BarChart>
              </ResponsiveContainer>
            </Box>
          </TableContainer>
        )}
      </ChartCard>

      {/* ── City spend donut ───────────────────────────────────────── */}
      <ChartCard title="Витрати за містом" subtitle="Частка від загального бюджету" height={420}>
        {(data?.byCity || []).length === 0 ? (
          <EmptyChart message="Немає даних" height={350} />
        ) : (
          <ResponsiveContainer width="100%" height={350}>
            <PieChart>
              <Pie
                data={data.byCity}
                dataKey="spend"
                nameKey="cityName"
                cx="50%"
                cy="44%"
                innerRadius={70}
                outerRadius={110}
                paddingAngle={2}
              >
                {data.byCity.map((_, i) => (
                  <Cell key={i} fill={DONUT_COLORS[i % DONUT_COLORS.length]} />
                ))}
              </Pie>
              <RechartsTooltip
                formatter={(v, _n, item) => [
                  `${formatCurrency(v)} ₴`,
                  item?.payload?.cityName || '',
                ]}
                contentStyle={{
                  borderRadius: 10,
                  border: `1px solid ${BORDER}`,
                  boxShadow: '0 4px 12px rgb(0 0 0 / .08)',
                }}
              />
              <Legend
                layout="horizontal"
                align="center"
                verticalAlign="bottom"
                wrapperStyle={{ fontSize: 12, paddingTop: 12 }}
              />
            </PieChart>
          </ResponsiveContainer>
        )}
      </ChartCard>

      {/* ── Anomalies (full-width card list) ───────────────────────── */}
      <ChartCard
        title="Аномалії витрат"
        subtitle="Категорії з найвищим темпом зростання (останній місяць)"
        height="auto"
      >
        {(data?.anomalies || []).length === 0 ? (
          <Typography sx={{ color: TEXT_MUTED, fontSize: 14, py: 2 }}>
            Даних немає або всі категорії в нормі.
          </Typography>
        ) : (
          <Grid container spacing={2} sx={{ mt: 0.5 }}>
            {data.anomalies.map((a) => {
              const isUp = a.growthRate >= 0;
              return (
                <Grid item xs={12} sm={6} lg={4} key={a.categoryId}>
                  <Box
                    sx={{
                      p: 2.5,
                      borderRadius: 2,
                      border: `1px solid ${isUp ? '#FED7AA' : '#BBF7D0'}`,
                      bgcolor: isUp ? '#FFF7ED' : '#F0FDF4',
                      height: '100%',
                    }}
                  >
                    <Stack
                      direction="row"
                      justifyContent="space-between"
                      alignItems="flex-start"
                      spacing={1}
                    >
                      <Typography
                        sx={{ fontSize: 15, fontWeight: 700, color: TEXT_PRIMARY, lineHeight: 1.3 }}
                      >
                        {a.categoryName}
                      </Typography>
                      <Stack direction="row" alignItems="center" spacing={0.5} flexShrink={0}>
                        {isUp && (
                          <WarningAmberOutlinedIcon sx={{ fontSize: 16, color: DANGER, mt: '1px' }} />
                        )}
                        <Typography
                          sx={{ fontWeight: 800, fontSize: 15, color: isUp ? DANGER : SUCCESS }}
                        >
                          {formatPct(a.growthRate)}
                        </Typography>
                      </Stack>
                    </Stack>
                    <Typography sx={{ fontSize: 13, color: TEXT_MUTED, mt: 1 }}>
                      Місячні витрати:{' '}
                      <Typography
                        component="span"
                        sx={{ fontWeight: 700, color: TEXT_PRIMARY, fontSize: 13 }}
                      >
                        {formatCurrency(a.monthlySpend)} ₴
                      </Typography>
                    </Typography>
                  </Box>
                </Grid>
              );
            })}
          </Grid>
        )}
      </ChartCard>
    </Box>
  );
};

export { SUPPLY_GRANULARITIES };
export default SupplyDashboard;
