import React, { useState, useMemo } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { useSelector } from 'react-redux';
import {
  Box, Typography, Button, Paper, Grid, IconButton, Chip,
  Accordion, AccordionSummary, AccordionDetails, CircularProgress, Alert,
  TextField, FormControl, Select, MenuItem, Snackbar,
} from '@mui/material';
import ArrowBackIcon from '@mui/icons-material/ArrowBack';
import EditOutlinedIcon from '@mui/icons-material/EditOutlined';
import ExpandMoreIcon from '@mui/icons-material/ExpandMore';
import ReceiptLongOutlinedIcon from '@mui/icons-material/ReceiptLongOutlined';
import PictureAsPdfIcon from '@mui/icons-material/PictureAsPdf';
import SwapHorizIcon from '@mui/icons-material/SwapHoriz';
import { LocalizationProvider } from '@mui/x-date-pickers/LocalizationProvider';
import { AdapterDateFns } from '@mui/x-date-pickers/AdapterDateFns';
import { DatePicker } from '@mui/x-date-pickers/DatePicker';
import { uk } from 'date-fns/locale';
import { format as formatDateFns } from 'date-fns';

import {
  useGetPatientSummaryQuery,
  useGetPatientVisitsQuery,
  useStartAppointmentMutation,
} from '../features/api/apiSlice';

import PaymentModal from '../components/Modals/PaymentModal';
import EditPatientModal from '../components/Modals/EditPatientModal';
import { generateInvoicePDF } from '../utils/generateInvoicePDF';

//   HELPERS
const formatCurrency = (val) => {
  const num = Number(val || 0);
  return `${num.toLocaleString('uk-UA', { minimumFractionDigits: 0, maximumFractionDigits: 0 })} грн`;
};

const toDate = (val) => {
  if (!val) return null;
  const d = val instanceof Date ? val : new Date(val);
  return isNaN(d.getTime()) ? null : d;
};

const formatDate = (val) => {
  const d = toDate(val);
  return d ? formatDateFns(d, 'dd.MM.yyyy', { locale: uk }) : '—';
};

const formatDateLong = (val) => {
  const d = toDate(val);
  return d ? formatDateFns(d, 'd MMMM, HH:mm', { locale: uk }) : '—';
};

const formatTime = (val) => {
  const d = toDate(val);
  return d ? formatDateFns(d, 'HH:mm', { locale: uk }) : '';
};

// "+380501234567" -> "+380 50 123 45 67"
const formatPhone = (raw = '') => {
  const s = String(raw).replace(/\s+/g, '');
  const m = s.match(/^\+?(\d{1,3})(\d{2,3})(\d{3})(\d{2})(\d{2})$/);
  return m ? `+${m[1]} ${m[2]} ${m[3]} ${m[4]} ${m[5]}` : raw;
};

// Status -> chip & action button mapping
const STATUS_PILL = {
  'Заплановано':   { bg: '#F1F5F9', color: '#475569' },
  'Очікує оплати': { bg: '#FFEDD5', color: '#9A3412' },
  'Оплачено':      { bg: '#DCFCE7', color: '#166534' },
  'Виконано':      { bg: '#DCFCE7', color: '#166534' },
  'В процесі':     { bg: '#DBEAFE', color: '#1E40AF' },
  'Скасовано':     { bg: '#FEE2E2', color: '#B91C1C' },
};
const getStatusPill = (name) => STATUS_PILL[name] || { bg: '#F1F5F9', color: '#334155' };

// ============================================================
//   STYLES
// ============================================================
const filterInputSx = {
  bgcolor: '#FFFFFF',
  borderRadius: '14px',
  '& .MuiOutlinedInput-notchedOutline': { borderColor: '#E2E8F0' },
  '&:hover .MuiOutlinedInput-notchedOutline': { borderColor: '#CBD5E1' },
  '&.Mui-focused .MuiOutlinedInput-notchedOutline': { borderColor: '#3525CD' },
};

const tinyLabelSx = {
  color: '#8A94A6',
  fontSize: '0.65rem',
  fontWeight: 800,
  textTransform: 'uppercase',
  letterSpacing: '0.04em',
  mb: 0.5,
};

// ============================================================
//   VISIT ROW
// ============================================================
const VisitRow = ({ visit, onStart, onPay, patientName, clinic, isDoctor = false }) => {
  // Build an invoice-shaped object from the visit and reuse the
  // exact same PDF utility as InvoicesPage. We map our visit fields
  // (services / invoice / doctorName / startDateTime) to the keys
  // generateInvoicePDF expects (procedures / invoiceNumber / etc).
  const handleGeneratePdf = () => {
    const invoicePayload = {
      invoiceNumber: visit?.invoice?.number || visit?.bookingId || '—',
      id: visit?.invoice?.number || visit?.bookingId || '—',
      paymentDateTime: visit?.invoice?.createdAt || visit?.endDateTime || visit?.startDateTime,
      date: visit?.invoice?.createdAt || visit?.endDateTime || visit?.startDateTime,
      patientName: patientName || '—',
      doctorName: visit?.doctorName || '—',
      procedures: (visit?.services || []).map((s) => ({
        name: s.name,
        price: s.price,
      })),
      amount: visit?.invoice?.amount ?? visit?.amount ?? 0,
    };
    generateInvoicePDF(invoicePayload, clinic || null);
  };

  const statusName = visit.statusName || '';
  const pill = getStatusPill(statusName);
  const startTime = formatTime(visit.startDateTime);
  const endTime = formatTime(visit.endDateTime);
  const timeRange = endTime ? `${startTime}-${endTime}` : startTime;

  // Action button by status
  let action = null;
  if (statusName === 'Заплановано') {
    action = (
      <Button
        variant="contained"
        disabled={visit.starting}
        onClick={(e) => { e.stopPropagation(); onStart?.(visit); }}
        sx={{
          bgcolor: '#3525CD', color: '#FFF', borderRadius: '999px',
          textTransform: 'none', fontWeight: 700, px: 2.5,
          boxShadow: '0px 8px 20px rgba(53, 37, 205, 0.25)',
          '&:hover': { bgcolor: '#2A1DB3' },
        }}
      >
        {visit.starting ? '...' : 'Почати'}
      </Button>
    );
  } else if (statusName === 'Очікує оплати' && !isDoctor) {
    // Doctors do not handle finances — hide "Сплатити".
    action = (
      <Button
        onClick={(e) => { e.stopPropagation(); onPay?.(visit); }}
        sx={{
          bgcolor: '#EEF2FF', color: '#3525CD', borderRadius: '999px',
          textTransform: 'none', fontWeight: 700, px: 2.5,
          '&:hover': { bgcolor: '#E0E7FF' },
        }}
      >
        Сплатити
      </Button>
    );
  } else if ((statusName === 'Оплачено' || statusName === 'Виконано') && !isDoctor) {
    // Financial PDF export is admin-only.
    action = (
      <Button
        startIcon={<PictureAsPdfIcon />}
        onClick={(e) => { e.stopPropagation(); handleGeneratePdf(); }}
        sx={{
          bgcolor: '#F1F5F9', color: '#475569', borderRadius: '999px',
          textTransform: 'none', fontWeight: 700, px: 2.5,
          '&:hover': { bgcolor: '#E2E8F0' },
        }}
      >
        PDF
      </Button>
    );
  }

  return (
    <Accordion
      disableGutters
      elevation={0}
      sx={{
        borderRadius: '20px !important',
        border: '1px solid #EEF1F6',
        bgcolor: '#FFFFFF',
        '&:before': { display: 'none' },
        overflow: 'hidden',
        '&.Mui-expanded': { borderColor: '#E0E7FF' },
      }}
    >
      <AccordionSummary
        expandIcon={<ExpandMoreIcon />}
        sx={{
          px: 2.5,
          '& .MuiAccordionSummary-content': { my: 1.5, alignItems: 'center', gap: 2 },
        }}
      >
        {/* Date pill */}
        <Box
          sx={{
            bgcolor: '#1E293B',
            color: '#FFFFFF',
            borderRadius: '999px',
            px: 2,
            py: 1,
            minWidth: 110,
            textAlign: 'center',
            flexShrink: 0,
          }}
        >
          <Typography sx={{ fontWeight: 700, fontSize: '0.78rem', lineHeight: 1.2 }}>
            {formatDate(visit.startDateTime)}
          </Typography>
          <Typography sx={{ fontSize: '0.7rem', opacity: 0.85 }}>
            {timeRange || '—'}
          </Typography>
        </Box>

        {/* Doctor */}
        <Box sx={{ flex: '1 1 220px', minWidth: 0 }}>
          <Typography sx={{ fontWeight: 800, color: '#151C22', fontSize: '0.95rem' }}>
            {visit.doctorName || '—'}
          </Typography>
          <Typography sx={{ color: '#8A94A6', fontSize: '0.8rem' }}>
            {visit.procedureName || visit.doctorSpecialization || '—'}
          </Typography>
        </Box>

        {/* Invoice */}
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, flex: '0 1 160px' }}>
          <ReceiptLongOutlinedIcon sx={{ color: '#8A94A6', fontSize: 18 }} />
          <Typography sx={{ color: '#475569', fontSize: '0.85rem', fontWeight: 600 }}>
            {visit.invoice
              ? `Рахунок №${visit.invoice.number}`
              : 'Рахунок не сформовано'}
          </Typography>
        </Box>

        {/* Amount */}
        <Box sx={{ flex: '0 1 140px', textAlign: 'left' }}>
          {visit.invoice ? (
            <>
              <Typography sx={{ fontWeight: 800, color: '#151C22', fontSize: '0.95rem' }}>
                {formatCurrency(visit.invoice.amount)}
              </Typography>
              <Typography sx={{ color: '#8A94A6', fontSize: '0.72rem' }}>
                ({(visit.invoice.paymentDateTime || visit.invoice.createdAt)
                ? formatDateFns(new Date(visit.invoice.paymentDateTime || visit.invoice.createdAt), 'dd.MM.yyyy HH:mm', { locale: uk })
                : '—'})
              </Typography>
            </>
          ) : (
            <Typography sx={{ color: '#CBD5E1', fontSize: '0.85rem' }}>—</Typography>
          )}
        </Box>

        {/* Status + Action */}
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5, ml: 'auto', mr: 1 }}>
          <Chip
            label={(statusName || '—').toUpperCase()}
            size="small"
            sx={{
              bgcolor: pill.bg, color: pill.color,
              fontWeight: 800, fontSize: '0.7rem', borderRadius: '999px',
              letterSpacing: '0.03em', px: 0.5,
            }}
          />
          {action}
        </Box>
      </AccordionSummary>

      <AccordionDetails sx={{ px: 2.5, pb: 2.5, pt: 0 }}>
        <Box sx={{ bgcolor: '#F8FAFC', borderRadius: '16px', p: 2.5 }}>
          <Grid container spacing={2.5}>
            {/* Services */}
            <Grid size={{ xs: 12, md: 4 }}>
              <Typography sx={tinyLabelSx}>Надані послуги</Typography>
              <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                {visit.services && visit.services.length > 0 ? (
                  visit.services.map((s, i) => (
                    <Box
                      key={`${s.id || i}_${s.name}`}
                      sx={{
                        bgcolor: '#FFFFFF',
                        border: '1px solid #EEF1F6',
                        borderRadius: '12px',
                        px: 1.5,
                        py: 1,
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                      }}
                    >
                      <Typography sx={{ fontSize: '0.85rem', color: '#151C22' }}>
                        {s.name || '—'}
                      </Typography>
                      <Typography sx={{ fontWeight: 700, color: '#3525CD', fontSize: '0.85rem' }}>
                        {formatCurrency(s.price)}
                      </Typography>
                    </Box>
                  ))
                ) : (
                  <Typography sx={{ color: '#8A94A6', fontSize: '0.85rem' }}>
                    Немає послуг
                  </Typography>
                )}
              </Box>
            </Grid>

            {/* Materials */}
            <Grid size={{ xs: 12, md: 4 }}>
              <Typography sx={tinyLabelSx}>Використані матеріали</Typography>
              <Box sx={{ display: 'flex', flexDirection: 'column', gap: 0.75 }}>
                {visit.materials && visit.materials.length > 0 ? (
                  visit.materials.map((m, i) => (
                    <Box
                      key={`${m.materialId || i}_${m.name}`}
                      sx={{ display: 'flex', alignItems: 'center', gap: 1 }}
                    >
                      <Box
                        sx={{
                          width: 8, height: 8, borderRadius: '50%',
                          bgcolor: '#3525CD', flexShrink: 0,
                        }}
                      />
                      <Typography sx={{ fontSize: '0.85rem', color: '#151C22' }}>
                        {m.name}
                        {m.quantity ? ` (${m.quantity}${m.unit ? ` ${m.unit}` : ''})` : ''}
                      </Typography>
                    </Box>
                  ))
                ) : (
                  <Typography sx={{ color: '#8A94A6', fontSize: '0.85rem' }}>
                    Не використовувалися
                  </Typography>
                )}
              </Box>
            </Grid>

            {/* Recommendations */}
            <Grid size={{ xs: 12, md: 4 }}>
              <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', mb: 0.5 }}>
                <Typography sx={tinyLabelSx}>Рекомендації / Опис</Typography>
                <SwapHorizIcon sx={{ color: '#CBD5E1', fontSize: 16 }} />
              </Box>
              <Box
                sx={{
                  bgcolor: '#FFFFFF',
                  border: '1px solid #EEF1F6',
                  borderRadius: '14px',
                  p: 1.5,
                  minHeight: 80,
                }}
              >
                {visit.recommendations ? (
                  <Typography
                    sx={{
                      fontStyle: 'italic',
                      color: '#475569',
                      fontSize: '0.85rem',
                      lineHeight: 1.5,
                    }}
                  >
                    «{visit.recommendations}»
                  </Typography>
                ) : (
                  <Typography sx={{ color: '#8A94A6', fontSize: '0.85rem' }}>
                    Немає рекомендацій
                  </Typography>
                )}
              </Box>
            </Grid>
          </Grid>
        </Box>
      </AccordionDetails>
    </Accordion>
  );
};

// ============================================================
//   PAGE
// ============================================================
const PatientProfilePage = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const patientId = Number(id);

  // Logged-in admin's clinic — drives mandatory clinic filtering on the
  // backend so this profile only ever shows data for the admin's branch.
  const authUser = useSelector((s) => s.auth.user);
  const role = useSelector((s) => s.auth.role);
  const isDoctor = role === 'Doctor';
  const callerDoctorId = authUser?.doctorId || null;
  const clinicId = authUser?.clinicId ?? authUser?.ClinicID ?? null;

  // Filters
  const [startDate, setStartDate] = useState(null);
  const [endDate, setEndDate] = useState(null);
  const [statusId, setStatusId] = useState('');
  const [doctorId, setDoctorId] = useState('');
  const [minAmount, setMinAmount] = useState('');
  const [maxAmount, setMaxAmount] = useState('');

  // Applied filter snapshot (so the list refetches only on Apply / Reset)
  const [appliedFilters, setAppliedFilters] = useState({});

  // Payment modal
  const [paymentInvoice, setPaymentInvoice] = useState(null);

  // Edit patient modal
  const [isEditOpen, setIsEditOpen] = useState(false);

  // "Start" UI feedback (no navigation)
  const [startingBookingId, setStartingBookingId] = useState(null);
  const [toast, setToast] = useState({ open: false, message: '', severity: 'success' });

  const [startAppointment] = useStartAppointmentMutation();

  const {
    data: summary,
    isLoading: summaryLoading,
    isError: summaryError,
  } = useGetPatientSummaryQuery(
    { id: patientId, clinicId, role, callerDoctorId },
    { skip: !patientId || !clinicId || (isDoctor && !callerDoctorId) },
  );

  const {
    data: visits = [],
    isFetching: visitsFetching,
    isError: visitsError,
  } = useGetPatientVisitsQuery(
    { id: patientId, clinicId, role, callerDoctorId, ...appliedFilters },
    { skip: !patientId || !clinicId || (isDoctor && !callerDoctorId) },
  );

  // Build dynamic doctor + status dictionaries from the visits payload
  // (avoids extra endpoints; works for the current patient's history).
  const statusOptions = useMemo(() => {
    const seen = new Map();
    for (const v of visits) {
      if (v.statusId && !seen.has(v.statusId)) {
        seen.set(v.statusId, v.statusName || '');
      }
    }
    return Array.from(seen.entries()).map(([sid, name]) => ({ id: sid, name }));
  }, [visits]);

  const doctorOptions = useMemo(() => {
    const seen = new Map();
    for (const v of visits) {
      const d = v.doctor;
      if (d?.id && !seen.has(d.id)) seen.set(d.id, d.name);
    }
    return Array.from(seen.entries()).map(([did, name]) => ({ id: did, name }));
  }, [visits]);

  const applyFilters = () => {
    setAppliedFilters({
      startDate:
        startDate instanceof Date && !isNaN(startDate.getTime())
          ? startDate.toISOString().slice(0, 10)
          : undefined,
      endDate:
        endDate instanceof Date && !isNaN(endDate.getTime())
          ? endDate.toISOString().slice(0, 10)
          : undefined,
      statusId: statusId || undefined,
      doctorId: doctorId || undefined,
      minAmount: minAmount === '' ? undefined : minAmount,
      maxAmount: maxAmount === '' ? undefined : maxAmount,
    });
  };

  const resetFilters = () => {
    setStartDate(null);
    setEndDate(null);
    setStatusId('');
    setDoctorId('');
    setMinAmount('');
    setMaxAmount('');
    setAppliedFilters({});
  };

  // "Start": fire the status-change mutation and STAY on this page.
  const handleStart = async (visit) => {
    if (!visit?.bookingId) return;
    setStartingBookingId(visit.bookingId);
    try {
      await startAppointment(visit.bookingId).unwrap();
      setToast({ open: true, message: 'Прийом розпочато', severity: 'success' });
    } catch (e) {
      setToast({
        open: true,
        message: e?.data?.message || 'Не вдалося розпочати прийом',
        severity: 'error',
      });
    } finally {
      setStartingBookingId(null);
    }
  };

  const handlePay = (visit) => {
    if (!visit?.appointmentId) return;
    setPaymentInvoice({
      appointmentId: visit.appointmentId,
      amount: visit.invoice?.amount ?? visit.amount ?? 0,
      number: visit.invoice?.number || null,
      // Fallback procedures list for PaymentModal's totalAmount fallback
      procedures: visit.services?.map((s) => ({ name: s.name, price: s.price })) || [],
    });
  };

  return (
    <LocalizationProvider dateAdapter={AdapterDateFns} adapterLocale={uk}>
      <Box sx={{ p: { xs: 3, md: 4 }, bgcolor: '#F8FAFC', minHeight: '100vh' }}>
        {/* HEADER */}
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5, mb: 3 }}>
          <IconButton
            onClick={() => navigate('/patients')}
            sx={{
              bgcolor: '#FFFFFF',
              border: '1px solid #EEF1F6',
              '&:hover': { bgcolor: '#F8FAFC' },
            }}
          >
            <ArrowBackIcon sx={{ color: '#475569' }} />
          </IconButton>
          <Typography variant="h4" sx={{ fontWeight: 800, color: '#151C22' }}>
            Профіль пацієнта
          </Typography>
        </Box>

        {summaryError && (
          <Alert severity="error" sx={{ mb: 2, borderRadius: '14px' }}>
            Не вдалося завантажити профіль пацієнта.
          </Alert>
        )}

        {/* MAIN INFO CARD */}
        <Paper
          elevation={0}
          sx={{
            p: 3,
            mb: 3,
            borderRadius: '24px',
            bgcolor: '#FFFFFF',
            border: '1px solid #EEF1F6',
            boxShadow: '0px 8px 24px rgba(21, 28, 34, 0.04)',
            display: 'flex',
            alignItems: 'center',
            gap: 3,
            flexWrap: 'wrap',
          }}
        >
          {summaryLoading ? (
            <Box sx={{ display: 'flex', justifyContent: 'center', flex: 1, py: 3 }}>
              <CircularProgress />
            </Box>
          ) : (
            <>
              {/* Patient identity */}
              <Box sx={{ flex: '1 1 280px', minWidth: 260 }}>
                <Typography
                  sx={{ fontWeight: 800, fontSize: '1.5rem', color: '#151C22', mb: 0.5 }}
                >
                  {summary?.fullName || '—'}
                </Typography>
                <Typography sx={{ color: '#475569', fontSize: '0.95rem' }}>
                  {summary?.age != null ? `${summary.age} р. ` : ''}
                  {summary?.birthDate ? `• ${formatDate(summary.birthDate)}` : ''}
                </Typography>
                {summary?.phone && (
                  <Typography
                    component="a"
                    href={`tel:${summary.phone}`}
                    sx={{
                      display: 'inline-block',
                      color: '#3525CD',
                      fontWeight: 700,
                      fontSize: '0.95rem',
                      mt: 0.5,
                      textDecoration: 'none',
                      '&:hover': { textDecoration: 'underline' },
                    }}
                  >
                    {formatPhone(summary.phone)}
                  </Typography>
                )}
              </Box>

              {/* Next visit + Total debt */}
              <Box sx={{ display: 'flex', gap: 4, flex: '1 1 320px' }}>
                <Box>
                  <Typography sx={tinyLabelSx}>Наступний візит</Typography>
                  <Typography sx={{ fontWeight: 800, color: '#151C22', fontSize: '1.05rem' }}>
                    {summary?.nextVisit ? formatDateLong(summary.nextVisit.dateTime) : '—'}
                  </Typography>
                </Box>
                <Box>
                  <Typography sx={tinyLabelSx}>До сплати</Typography>
                  <Typography
                    sx={{
                      fontWeight: 800,
                      color: Number(summary?.totalDebt || 0) > 0 ? '#EA580C' : '#166534',
                      fontSize: '1.05rem',
                    }}
                  >
                    {formatCurrency(summary?.totalDebt || 0)}
                  </Typography>
                </Box>
              </Box>

              {/* Actions */}
              <Box sx={{ display: 'flex', gap: 1.5, ml: 'auto', flexWrap: 'wrap' }}>
                {!isDoctor && (
                <Button
                  variant="outlined"
                  onClick={() => setIsEditOpen(true)}
                  startIcon={<EditOutlinedIcon />}
                  sx={{
                    color: '#475569',
                    borderColor: '#E2E8F0',
                    borderRadius: '999px',
                    textTransform: 'none',
                    fontWeight: 700,
                    px: 2.5,
                    '&:hover': { borderColor: '#3525CD', color: '#3525CD', bgcolor: '#EEF2FF' },
                  }}
                >
                  Редагувати
                </Button>
                )}
              </Box>
            </>
          )}
        </Paper>

        {/* FILTERS */}
        <Paper
          elevation={0}
          sx={{
            p: 2,
            mb: 3,
            borderRadius: '20px',
            bgcolor: '#FFFFFF',
            border: '1px solid #EEF1F6',
            display: 'flex',
            flexWrap: 'wrap',
            gap: 2,
            alignItems: 'center',
          }}
        >
          <DatePicker
            label="Період: від"
            value={startDate}
            onChange={setStartDate}
            format="dd.MM.yyyy"
            slotProps={{ textField: { size: 'small', sx: { ...filterInputSx, width: 170 } } }}
          />
          <DatePicker
            label="до"
            value={endDate}
            onChange={setEndDate}
            format="dd.MM.yyyy"
            slotProps={{ textField: { size: 'small', sx: { ...filterInputSx, width: 170 } } }}
          />

          <FormControl size="small" sx={{ minWidth: 180 }}>
            <Select
              value={statusId}
              onChange={(e) => setStatusId(e.target.value)}
              displayEmpty
              sx={filterInputSx}
              renderValue={(v) => {
                if (!v) return <Box sx={{ color: '#8A94A6' }}>Статус: Всі</Box>;
                const s = statusOptions.find((x) => x.id === v);
                return `Статус: ${s?.name || ''}`;
              }}
            >
              <MenuItem value="">Всі статуси</MenuItem>
              {statusOptions.map((s) => (
                <MenuItem key={s.id} value={s.id}>{s.name}</MenuItem>
              ))}
            </Select>
          </FormControl>

          <FormControl size="small" sx={{ minWidth: 200 }}>
            <Select
              value={doctorId}
              onChange={(e) => setDoctorId(e.target.value)}
              displayEmpty
              sx={filterInputSx}
              renderValue={(v) => {
                if (!v) return <Box sx={{ color: '#8A94A6' }}>Лікар: Всі лікарі</Box>;
                const d = doctorOptions.find((x) => x.id === v);
                return `Лікар: ${d?.name || ''}`;
              }}
            >
              <MenuItem value="">Всі лікарі</MenuItem>
              {doctorOptions.map((d) => (
                <MenuItem key={d.id} value={d.id}>{d.name}</MenuItem>
              ))}
            </Select>
          </FormControl>

          <Box sx={{ display: 'flex', gap: 1 }}>
            <TextField
              size="small"
              type="number"
              placeholder="Сума від"
              value={minAmount}
              onChange={(e) => setMinAmount(e.target.value)}
              sx={{ ...filterInputSx, width: 120 }}
            />
            <TextField
              size="small"
              type="number"
              placeholder="до"
              value={maxAmount}
              onChange={(e) => setMaxAmount(e.target.value)}
              sx={{ ...filterInputSx, width: 100 }}
            />
          </Box>

          <Box sx={{ ml: 'auto', display: 'flex', gap: 1 }}>
            <Button
              variant="contained"
              onClick={applyFilters}
              sx={{
                bgcolor: '#3525CD', color: '#FFFFFF', borderRadius: '999px',
                textTransform: 'none', fontWeight: 700, px: 3,
                boxShadow: '0px 8px 20px rgba(53, 37, 205, 0.25)',
                '&:hover': { bgcolor: '#2A1DB3' },
              }}
            >
              Застосувати
            </Button>
            <Button
              onClick={resetFilters}
              sx={{
                color: '#475569', textTransform: 'none', fontWeight: 700, px: 2,
              }}
            >
              Скинути
            </Button>
          </Box>
        </Paper>

        {/* VISITS FEED */}
        {visitsError && (
          <Alert severity="error" sx={{ mb: 2, borderRadius: '14px' }}>
            Не вдалося завантажити історію візитів.
          </Alert>
        )}

        {visitsFetching && visits.length === 0 ? (
          <Box sx={{ display: 'flex', justifyContent: 'center', py: 6 }}>
            <CircularProgress />
          </Box>
        ) : visits.length === 0 ? (
          <Paper
            elevation={0}
            sx={{
              p: 6, textAlign: 'center', borderRadius: '20px',
              bgcolor: '#FFFFFF', color: '#8A94A6',
            }}
          >
            Візитів за вибраними критеріями не знайдено
          </Paper>
        ) : (
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1.5 }}>
            {visits.map((v) => (
              <VisitRow
                key={v.bookingId}
                visit={{ ...v, starting: startingBookingId === v.bookingId }}
                onStart={handleStart}
                onPay={handlePay}
                patientName={summary?.fullName || ''}
                clinic={
                  authUser?.clinicName
                    ? { name: authUser.clinicName }
                    : null
                }
                isDoctor={isDoctor}
              />
            ))}
          </Box>
        )}

        {/* MODALS */}
        <EditPatientModal
          isOpen={isEditOpen}
          onClose={() => setIsEditOpen(false)}
          patientData={summary ? {
            id: summary.id,
            fullName: summary.fullName,
            phone: summary.phone,
            birthDate: summary.birthDate,
          } : null}
        />

        <PaymentModal
          open={Boolean(paymentInvoice)}
          onClose={() => setPaymentInvoice(null)}
          invoice={paymentInvoice}
        />

        <Snackbar
          open={toast.open}
          autoHideDuration={3500}
          onClose={() => setToast((t) => ({ ...t, open: false }))}
          anchorOrigin={{ vertical: 'bottom', horizontal: 'center' }}
        >
          <Alert
            severity={toast.severity}
            variant="filled"
            sx={{ borderRadius: '14px' }}
            onClose={() => setToast((t) => ({ ...t, open: false }))}
          >
            {toast.message}
          </Alert>
        </Snackbar>
      </Box>
    </LocalizationProvider>
  );
};

export default PatientProfilePage;
