import React, { useState, useMemo, useEffect } from 'react';
import { useSelector } from 'react-redux';
import {
  Box, Typography, Paper, Grid, TextField, Select, MenuItem,
  InputAdornment, Accordion, AccordionSummary, AccordionDetails,
  Button, IconButton, Divider, CircularProgress, Alert, Pagination,
} from '@mui/material';
import SearchIcon from '@mui/icons-material/Search';
import ExpandMoreIcon from '@mui/icons-material/ExpandMore';
import KeyboardArrowDownIcon from '@mui/icons-material/KeyboardArrowDown';
import KeyboardArrowUpIcon from '@mui/icons-material/KeyboardArrowUp';
import PictureAsPdfIcon from '@mui/icons-material/PictureAsPdf';
import PaymentsOutlinedIcon from '@mui/icons-material/PaymentsOutlined';
import HourglassEmptyIcon from '@mui/icons-material/HourglassEmpty';
import CheckCircleOutlinedIcon from '@mui/icons-material/CheckCircleOutlined';
import { useGetInvoicesQuery } from '../features/api/apiSlice';
import PaymentModal from '../components/Modals/PaymentModal';
import { format } from 'date-fns';
import { LocalizationProvider } from '@mui/x-date-pickers/LocalizationProvider';
import { AdapterDateFns } from '@mui/x-date-pickers/AdapterDateFns';
import { DatePicker } from '@mui/x-date-pickers/DatePicker';
import { uk } from 'date-fns/locale';
import { generateInvoicePDF } from '../utils/generateInvoicePDF';

const formatCurrency = (amount) => {
  return new Intl.NumberFormat('uk-UA', { style: 'currency', currency: 'UAH', maximumFractionDigits: 0 }).format(amount);
};

const formatDate = (dateString) => {
  if (!dateString) return 'Невідомо';
  try {
    return format(new Date(dateString), 'dd.MM.yyyy HH:mm');
  } catch (e) {
    return dateString;
  }
};

const getStatusStyle = (status) => {
  switch (status) {
    case 'paid':
      return { bg: '#E6F6ED', color: '#1A9E47', text: 'Оплачено' };
    case 'pending':
      return { bg: '#FFF4E5', color: '#F5A623', text: 'Очікує оплати' };
    default:
      return { bg: '#F0F4F8', color: '#8A94A6', text: 'Очікує генерації' };
  }
};

const LIMIT = 15;

const InvoicesPage = () => {
  const authUser = useSelector((state) => state.auth.user);
  // Auth state stores `clinicId` (camelCase). The previous lookup used
  // the wrong casing (`ClinicID`) so it always fell through to the
  // hard-coded `1`, leaking clinic-1 invoices to every other branch.
  const clinicId = authUser?.clinicId ?? null;

  // Filters state
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');

  // Applied state — drives the actual API query
  const [period, setPeriod] = useState('today');
  const [customStart, setCustomStart] = useState(null);
  const [customEnd, setCustomEnd] = useState(null);

  // Pending state — controlled by the UI until Apply is clicked
  const [pendingPeriod, setPendingPeriod] = useState('today');
  const [pendingCustomStart, setPendingCustomStart] = useState(null);
  const [pendingCustomEnd, setPendingCustomEnd] = useState(null);

  const handleApplyPeriod = () => {
    setPeriod(pendingPeriod);
    setCustomStart(pendingCustomStart);
    setCustomEnd(pendingCustomEnd);
  };

  const isPendingDirty =
    pendingPeriod !== period ||
    pendingCustomStart !== customStart ||
    pendingCustomEnd !== customEnd;

  const dateParams = useMemo(() => {
    const today = new Date();

    const getSafeDateStr = (dateObj) => {
      if (!dateObj) return '';
      if (isNaN(dateObj.getTime())) {
        return format(new Date(), 'yyyy-MM-dd');
      }
      return format(dateObj, 'yyyy-MM-dd');
    };

    if (period === 'today') {
      const todayStr = format(today, 'yyyy-MM-dd');
      return { startDate: todayStr, endDate: todayStr };
    }
    if (period === 'yesterday') {
      const yesterday = new Date(today);
      yesterday.setDate(yesterday.getDate() - 1);
      const yStr = format(yesterday, 'yyyy-MM-dd');
      return { startDate: yStr, endDate: yStr };
    }
    if (period === 'week') {
      const startOfWeek = new Date(today);
      startOfWeek.setDate(today.getDate() - 7);
      return { startDate: format(startOfWeek, 'yyyy-MM-dd'), endDate: format(today, 'yyyy-MM-dd') };
    }
    if (period === 'month') {
      const startOfMonth = new Date(today);
      startOfMonth.setDate(today.getDate() - 30);
      return { startDate: format(startOfMonth, 'yyyy-MM-dd'), endDate: format(today, 'yyyy-MM-dd') };
    }
    if (period === 'custom') {
      return {
        startDate: getSafeDateStr(customStart),
        endDate: getSafeDateStr(customEnd)
      };
    }
    return { startDate: '', endDate: '' };
  }, [period, customStart, customEnd]);

  // Якщо вибрано "custom", але дати не задані - можливо не варто робити запит, або він поверне пустий
  // Ми дозволимо хуку працювати, але startDate буде пустим, і бекенд візьме "сьогодні".
  
  const { data, isLoading, isError } = useGetInvoicesQuery(
    { clinicId, startDate: dateParams.startDate, endDate: dateParams.endDate },
    { skip: !clinicId }
  );

  const stats = data?.stats || { totalPaidAmount: 0, totalPendingAmount: 0 };
  const clinic = data?.clinic || null;
  const invoicesRaw = data?.invoices || [];

  // Local filtering
  const filteredInvoices = useMemo(() => {
    return invoicesRaw.filter(inv => {
      // Status filter
      if (statusFilter !== 'all' && inv.status !== statusFilter) return false;

      // Search filter
      if (searchQuery) {
        const query = searchQuery.toLowerCase();
        const patientMatch = inv.patientName?.toLowerCase().includes(query);
        const doctorMatch = inv.doctorName?.toLowerCase().includes(query);
        const idMatch = inv.id?.toLowerCase().includes(query);
        if (!patientMatch && !doctorMatch && !idMatch) return false;
      }
      return true;
    });
  }, [invoicesRaw, searchQuery, statusFilter]);

  // Pagination
  const [page, setPage] = useState(1);
  const totalPages = Math.max(1, Math.ceil(filteredInvoices.length / LIMIT));
  const paginatedInvoices = useMemo(
    () => filteredInvoices.slice((page - 1) * LIMIT, page * LIMIT),
    [filteredInvoices, page],
  );

  // Reset to first page whenever the filtered set changes
  useEffect(() => { setPage(1); }, [searchQuery, statusFilter, period, customStart, customEnd]);

  // Expand state
  const [expanded, setExpanded] = useState(false);
  const handleAccordionChange = (panel) => (event, isExpanded) => {
    setExpanded(isExpanded ? panel : false);
  };

  // Payment modal state
  const [paymentInvoice, setPaymentInvoice] = useState(null);
  const handleOpenPayment = (inv) => setPaymentInvoice(inv);
  const handleClosePayment = () => setPaymentInvoice(null);

  const pageContainerStyles = {
    flexGrow: 1, p: 4, bgcolor: '#F8FAFC', minHeight: '100vh',
    display: 'flex', flexDirection: 'column'
  };

  return (
    <Box sx={pageContainerStyles}>
      {/* HEADER SECTION */}
      <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', mb: 4 }}>
        <Box>
          <Typography variant="h4" sx={{ fontWeight: 800, color: '#151C22', fontFamily: 'Manrope', mb: 1 }}>
            Рахунки та Оплати
          </Typography>
          <Typography sx={{ color: '#8A94A6', fontSize: '0.95rem' }}>
            Керування фінансовими операціями клініки
          </Typography>
        </Box>

        <Box sx={{ display: 'flex', gap: 3 }}>
          {/* Надходження Widget */}
          <Paper elevation={0} sx={{ p: 2.5, borderRadius: '24px', display: 'flex', alignItems: 'center', gap: 2, minWidth: '220px', border: '1px solid #F0F4F8' }}>
            <Box sx={{ width: 48, height: 48, borderRadius: '16px', bgcolor: 'rgba(26, 158, 71, 0.1)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
              <PaymentsOutlinedIcon sx={{ color: '#1A9E47' }} />
            </Box>
            <Box>
              <Typography sx={{ color: '#8A94A6', fontSize: '0.75rem', fontWeight: 700, textTransform: 'uppercase', mb: 0.5 }}>
                Надходження
              </Typography>
              <Typography sx={{ color: '#1A9E47', fontSize: '1.25rem', fontWeight: 800 }}>
                {formatCurrency(stats.totalPaidAmount)}
              </Typography>
            </Box>
          </Paper>

          {/* Очікують оплати Widget */}
          <Paper elevation={0} sx={{ p: 2.5, borderRadius: '24px', display: 'flex', alignItems: 'center', gap: 2, minWidth: '220px', border: '1px solid #F0F4F8' }}>
            <Box sx={{ width: 48, height: 48, borderRadius: '16px', bgcolor: 'rgba(245, 166, 35, 0.1)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
              <HourglassEmptyIcon sx={{ color: '#F5A623' }} />
            </Box>
            <Box>
              <Typography sx={{ color: '#8A94A6', fontSize: '0.75rem', fontWeight: 700, textTransform: 'uppercase', mb: 0.5 }}>
                Очікують оплати
              </Typography>
              <Typography sx={{ color: '#F5A623', fontSize: '1.25rem', fontWeight: 800 }}>
                {formatCurrency(stats.totalPendingAmount)}
              </Typography>
            </Box>
          </Paper>
        </Box>
      </Box>

      {/* FILTER BAR */}
      <Paper elevation={0} sx={{ p: 2, borderRadius: '16px', mb: 4, display: 'flex', gap: 2, alignItems: 'center', border: '1px solid #F0F4F8' }}>
        <TextField
          placeholder="Пошук за ПІБ або номером..."
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          size="small"
          InputProps={{
            startAdornment: <InputAdornment position="start"><SearchIcon sx={{ color: '#8A94A6' }} /></InputAdornment>,
            sx: { borderRadius: '12px', bgcolor: '#F8FAFC', '& fieldset': { border: 'none' } }
          }}
          sx={{ flexGrow: 1 }}
        />

        <Select
          value={pendingPeriod}
          onChange={(e) => setPendingPeriod(e.target.value)}
          size="small"
          sx={{ borderRadius: '12px', bgcolor: '#F8FAFC', minWidth: '160px', '& fieldset': { border: 'none' } }}
        >
          <MenuItem value="today">Період: Сьогодні</MenuItem>
          <MenuItem value="yesterday">Період: Вчора</MenuItem>
          <MenuItem value="week">Період: Останні 7 днів</MenuItem>
          <MenuItem value="month">Період: Останні 30 днів</MenuItem>
          <MenuItem value="custom">Точний період...</MenuItem>
        </Select>

        {pendingPeriod === 'custom' && (
          <LocalizationProvider dateAdapter={AdapterDateFns} adapterLocale={uk}>
            <Box sx={{ display: 'flex', gap: 1, alignItems: 'center' }}>
              <DatePicker
                value={pendingCustomStart}
                onChange={(newValue) => setPendingCustomStart(newValue)}
                slotProps={{ textField: { size: 'small', sx: { width: '140px', bgcolor: '#F8FAFC', borderRadius: '12px', '& fieldset': { border: 'none' } } } }}
              />
              <Typography sx={{ color: '#8A94A6' }}>-</Typography>
              <DatePicker
                value={pendingCustomEnd}
                onChange={(newValue) => setPendingCustomEnd(newValue)}
                slotProps={{ textField: { size: 'small', sx: { width: '140px', bgcolor: '#F8FAFC', borderRadius: '12px', '& fieldset': { border: 'none' } } } }}
              />
            </Box>
          </LocalizationProvider>
        )}

        <Button
          variant="contained"
          onClick={handleApplyPeriod}
          disabled={!isPendingDirty}
          size="small"
          sx={{
            bgcolor: '#3525CD', color: 'white', borderRadius: '12px',
            textTransform: 'none', fontWeight: 600, px: 2.5, whiteSpace: 'nowrap',
            '&:hover': { bgcolor: '#2A1DA8' },
            '&.Mui-disabled': { bgcolor: '#E2E8F0', color: '#8A94A6' }
          }}
        >
          Застосувати
        </Button>

        <Select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          size="small"
          sx={{ borderRadius: '12px', bgcolor: '#F8FAFC', minWidth: '160px', '& fieldset': { border: 'none' } }}
        >
          <MenuItem value="all">Статус: Всі</MenuItem>
          <MenuItem value="pending">Очікує оплати</MenuItem>
          <MenuItem value="paid">Оплачено</MenuItem>
        </Select>
      </Paper>

      {/* INVOICES LIST */}
      <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
        {isLoading && <CircularProgress sx={{ alignSelf: 'center', mt: 4 }} />}
        {isError && <Alert severity="error">Помилка завантаження рахунків</Alert>}
        {!isLoading && !isError && filteredInvoices.length === 0 && (
          <Typography sx={{ textAlign: 'center', color: '#8A94A6', mt: 4 }}>Немає рахунків за обраними критеріями</Typography>
        )}

        {paginatedInvoices.map((inv) => {
          const isExp = expanded === inv.id;
          const statusStyle = getStatusStyle(inv.status);

          return (
            <Accordion
              key={inv.id}
              expanded={isExp}
              onChange={handleAccordionChange(inv.id)}
              elevation={0}
              disableGutters
              sx={{
                borderRadius: '24px !important',
                border: '1px solid #F0F4F8',
                '&:before': { display: 'none' },
                overflow: 'hidden',
                transition: 'all 0.3s'
              }}
            >
              <AccordionSummary
                expandIcon={null}
                sx={{ p: 0, m: 0, '& .MuiAccordionSummary-content': { m: 0, p: 3 } }}
              >
                <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', width: '100%', gap: 2, flexWrap: 'wrap' }}>
                  <Box sx={{ flex: '1 1 200px', minWidth: '180px' }}>
                    <Typography sx={{ color: '#8A94A6', fontSize: '0.75rem', mb: 0.5 }}>Номер рахунку • Дата</Typography>
                    <Box sx={{ display: 'flex', alignItems: 'baseline', flexWrap: 'wrap', gap: 0.5 }}>
                      <Typography
                        sx={{
                          fontWeight: inv.status === 'pending' ? 600 : 700,
                          color: inv.status === 'pending' ? '#3525CD' : '#151C22',
                          fontSize: '0.95rem',
                          fontStyle: inv.status === 'pending' ? 'italic' : 'normal'
                        }}
                      >
                        {inv.status === 'pending' ? 'Очікує генерації' : inv.id}
                      </Typography>
                      <Typography sx={{ color: '#3525CD', fontSize: '0.8rem', fontWeight: 600 }}>
                        • {formatDate(inv.paymentDateTime || inv.date)}
                      </Typography>
                    </Box>
                  </Box>

                  <Box sx={{ flex: '1 1 150px', minWidth: '120px' }}>
                    <Typography sx={{ color: '#8A94A6', fontSize: '0.75rem', mb: 0.5 }}>Пацієнт</Typography>
                    <Typography sx={{ fontWeight: 700, color: '#3525CD', fontSize: '0.9rem' }}>
                      {inv.patientName}
                    </Typography>
                  </Box>

                  <Box sx={{ flex: '1 1 150px', minWidth: '120px' }}>
                    <Typography sx={{ color: '#8A94A6', fontSize: '0.75rem', mb: 0.5 }}>Лікар</Typography>
                    <Typography sx={{ fontWeight: 700, color: '#3525CD', fontSize: '0.9rem' }}>
                      {inv.doctorName}
                    </Typography>
                  </Box>

                  <Box sx={{ flex: '1 1 100px', minWidth: '100px' }}>
                    <Typography sx={{ color: '#8A94A6', fontSize: '0.75rem', mb: 0.5 }}>Сума</Typography>
                    <Typography sx={{ fontWeight: 800, color: '#151C22', fontSize: '1rem' }}>
                      {formatCurrency(inv.amount)}
                    </Typography>
                  </Box>

                  <Box sx={{ flex: '1 1 120px', minWidth: '120px' }}>
                    <Typography sx={{ color: '#8A94A6', fontSize: '0.75rem', mb: 0.5 }}>Статус</Typography>
                    <Box sx={{ bgcolor: statusStyle.bg, color: statusStyle.color, px: 1.5, py: 0.5, borderRadius: '8px', display: 'inline-block', fontSize: '0.75rem', fontWeight: 700 }}>
                      {statusStyle.text}
                    </Box>
                  </Box>

                  <Box sx={{ display: 'flex', justifyContent: 'flex-end', alignItems: 'center', gap: 2, ml: 'auto' }}>
                    {inv.status === 'pending' ? (
                      <Button
                        variant="contained"
                        sx={{ bgcolor: '#3525CD', color: 'white', borderRadius: '12px', textTransform: 'none', fontWeight: 600, px: 3, '&:hover': { bgcolor: '#2A1DA8' } }}
                        onClick={(e) => { e.stopPropagation(); handleOpenPayment(inv); }}
                      >
                        Оплатити
                      </Button>
                    ) : (
                      <Button
                        variant="outlined"
                        startIcon={<PictureAsPdfIcon />}
                        sx={{ borderRadius: '12px', textTransform: 'none', fontWeight: 600, color: '#151C22', borderColor: '#E2E8F0', '&:hover': { bgcolor: '#F8FAFC' } }}
                        onClick={(e) => { 
                          e.stopPropagation(); 
                          generateInvoicePDF(inv, clinic);
                        }}
                      >
                        PDF
                      </Button>
                    )}
                    <IconButton size="small" sx={{ color: '#8A94A6' }}>
                      {isExp ? <KeyboardArrowUpIcon /> : <KeyboardArrowDownIcon />}
                    </IconButton>
                  </Box>
                </Box>
              </AccordionSummary>

              <AccordionDetails sx={{ p: 4, pt: 0, bgcolor: '#FAFCFF' }}>
                <Divider sx={{ mb: 3 }} />
                <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
                  {inv.procedures?.map((proc, idx) => (
                    <Box key={idx} sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                      <Box sx={{ display: 'flex', alignItems: 'center', gap: 2 }}>
                        <Box sx={{ width: 8, height: 8, borderRadius: '50%', bgcolor: '#D9DDE3' }} />
                        <Typography sx={{ color: '#464555', fontWeight: 600 }}>{proc.name}</Typography>
                      </Box>
                      <Box sx={{ flexGrow: 1, borderBottom: '1px dashed #E2E8F0', mx: 2, opacity: 0.5 }} />
                      <Typography sx={{ fontWeight: 700, color: '#151C22' }}>
                        {formatCurrency(proc.price)}
                      </Typography>
                    </Box>
                  ))}
                </Box>

                <Box sx={{ display: 'flex', justifyContent: 'flex-end', mt: 4 }}>
                  <Box sx={{ textAlign: 'right' }}>
                    <Typography sx={{ color: '#8A94A6', fontSize: '0.7rem', fontWeight: 700, letterSpacing: '1px', textTransform: 'uppercase', mb: 0.5 }}>
                      Загальна сума
                    </Typography>
                    <Typography sx={{ fontWeight: 800, fontSize: '1.5rem', color: '#151C22' }}>
                      {formatCurrency(inv.amount)}
                    </Typography>
                  </Box>
                </Box>
              </AccordionDetails>
            </Accordion>
          );
        })}
      </Box>

      {/* PAGINATION FOOTER */}
      {totalPages > 1 && (
        <Box
          sx={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            mt: 3,
            px: 1,
          }}
        >
          <Typography sx={{ color: '#8A94A6', fontSize: '0.875rem' }}>
            {filteredInvoices.length > 0
              ? `${(page - 1) * LIMIT + 1}–${Math.min(page * LIMIT, filteredInvoices.length)} із ${filteredInvoices.length}`
              : '0 рахунків'}
          </Typography>
          <Pagination
            count={totalPages}
            page={page}
            onChange={(_, val) => setPage(val)}
            shape="rounded"
            sx={{
              '& .MuiPaginationItem-root': {
                borderRadius: '10px',
                fontWeight: 600,
                color: '#464555',
              },
              '& .Mui-selected': {
                bgcolor: '#3525CD !important',
                color: '#FFFFFF !important',
              },
            }}
          />
        </Box>
      )}

      <PaymentModal
        open={Boolean(paymentInvoice)}
        onClose={handleClosePayment}
        invoice={paymentInvoice}
      />
    </Box>
  );
};

export default InvoicesPage;
