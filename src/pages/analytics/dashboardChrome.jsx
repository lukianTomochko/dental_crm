import React from 'react';
import { Box, Card, CardContent, Grid, Paper, Stack, Typography } from '@mui/material';

export const PRIMARY = '#3525CD';
export const TEXT_PRIMARY = '#151C22';
export const TEXT_MUTED = '#64748B';
export const BORDER = '#E5E7EB';
export const SUCCESS = '#16A34A';
export const DANGER = '#DC2626';
export const ACCENT = '#F97316';

export const DONUT_COLORS = [
  '#3525CD',
  '#F97316',
  '#16A34A',
  '#DC2626',
  '#0EA5E9',
  '#9333EA',
  '#EAB308',
  '#14B8A6',
];

export const KpiCard = ({ icon, label, value, color, suffix, xs = 12, sm = 6, md = 3 }) => (
  // xs=12 → stacked on mobile, sm=6 → 2-per-row on tablet, md=3 → 4-in-row on desktop+
  <Grid item xs={xs} sm={sm} md={md}>
    <Card
      sx={{
        borderRadius: 1,
        border: `1px solid ${BORDER}`,
        boxShadow: '0 1px 3px 0 rgb(0 0 0 / .07)',
        height: '100%',
      }}
    >
      <CardContent sx={{ p: 3, '&:last-child': { pb: 3 } }}>
        <Stack direction="row" spacing={1.5} alignItems="center" sx={{ mb: 2 }}>
          <Box
            sx={{
              width: 42,
              height: 42,
              borderRadius: 2,
              bgcolor: `${color}18`,
              color,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              flexShrink: 0,
            }}
          >
            {icon}
          </Box>
          <Typography sx={{ color: TEXT_MUTED, fontSize: 13, fontWeight: 600, lineHeight: 1.3 }}>
            {label}
          </Typography>
        </Stack>
        <Typography sx={{ fontSize: 30, fontWeight: 800, color: TEXT_PRIMARY, lineHeight: 1 }}>
          {value}
          {suffix ? (
            <Typography
              component="span"
              sx={{ fontSize: 15, color: TEXT_MUTED, ml: 0.75, fontWeight: 600 }}
            >
              {suffix}
            </Typography>
          ) : null}
        </Typography>
      </CardContent>
    </Card>
  </Grid>
);

export const ChartCard = ({ title, subtitle, children, height, headerRight }) => (
  <Paper
    sx={{
      p: 3,
      borderRadius: 3,
      border: `1px solid ${BORDER}`,
      boxShadow: '0 1px 3px 0 rgb(0 0 0 / .07)',
      height: '100%',
      minHeight: height,
    }}
  >
    <Box sx={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: 1 }}>
      <Box sx={{ flex: 1, minWidth: 0 }}>
        <Typography sx={{ fontSize: 17, fontWeight: 700, color: TEXT_PRIMARY }}>{title}</Typography>
        {subtitle ? (
          <Typography sx={{ fontSize: 12, color: TEXT_MUTED, mb: 2 }}>{subtitle}</Typography>
        ) : (
          <Box sx={{ mb: 2 }} />
        )}
      </Box>
      {headerRight && <Box sx={{ flexShrink: 0 }}>{headerRight}</Box>}
    </Box>
    {children}
  </Paper>
);

export const EmptyChart = ({ message, height = 360 }) => (
  <Box sx={{ height, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
    <Typography sx={{ color: TEXT_MUTED, fontSize: 14 }}>{message}</Typography>
  </Box>
);

export const formatInt = (n) => Number(n || 0).toLocaleString('uk-UA');
export const formatCurrency = (n) =>
  Number(n || 0).toLocaleString('uk-UA', { maximumFractionDigits: 0 });
export const formatPct = (n, digits = 1) => {
  const v = Number(n || 0) * 100;
  return `${v >= 0 ? '+' : ''}${v.toFixed(digits)}%`;
};
export const formatRatio = (n, digits = 3) => Number(n || 0).toFixed(digits);
