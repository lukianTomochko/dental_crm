import React, { useState, useMemo, useRef, useEffect } from 'react';
import { useSelector } from 'react-redux';
import {
  Box, Typography, Button, Grid, Paper, IconButton, Menu, MenuItem,
  Chip, LinearProgress, Pagination, CircularProgress, Alert, FormControl,
  Select, Table, TableBody, TableCell, TableContainer, TableHead, TableRow,
  Accordion, AccordionSummary, AccordionDetails, Divider, Tooltip,
  Checkbox, ListItemText,
  Dialog, DialogTitle, DialogContent, DialogContentText, DialogActions,
} from '@mui/material';
import AddIcon from '@mui/icons-material/Add';
import MoreVertIcon from '@mui/icons-material/MoreVert';
import CalendarMonthOutlinedIcon from '@mui/icons-material/CalendarMonthOutlined';
import ChevronLeftIcon from '@mui/icons-material/ChevronLeft';
import ChevronRightIcon from '@mui/icons-material/ChevronRight';
import ExpandMoreIcon from '@mui/icons-material/ExpandMore';
import ReceiptLongOutlinedIcon from '@mui/icons-material/ReceiptLongOutlined';
import LocalShippingOutlinedIcon from '@mui/icons-material/LocalShippingOutlined';
import { LocalizationProvider } from '@mui/x-date-pickers/LocalizationProvider';
import { AdapterDateFns } from '@mui/x-date-pickers/AdapterDateFns';
import { DatePicker } from '@mui/x-date-pickers/DatePicker';
import { uk } from 'date-fns/locale';
import { format as formatDateFns } from 'date-fns';

import {
  useGetSupplyRequestsQuery,
  useGetSupplyRequestDetailsQuery,
  useGetSupplySuppliersQuery,
  useGetSupplyStatusesQuery,
  useCancelSupplyRequestMutation,
  useDeleteSupplyDeliveryMutation,
} from '../features/api/apiSlice';
import CreateSupplyRequestModal from '../components/Modals/CreateSupplyRequestModal';
import AddDeliveryModal from '../components/Modals/AddDeliveryModal';

// ============================================================
//   HELPERS
// ============================================================
const formatCurrency = (val) => {
  const num = Number(val || 0);
  return `${num.toLocaleString('uk-UA', { minimumFractionDigits: 0, maximumFractionDigits: 0 })} грн`;
};

const formatDateTime = (val) => {
  if (!val) return '—';
  const d = new Date(val);
  if (isNaN(d.getTime())) return '—';
  return formatDateFns(d, 'dd.MM.yyyy | HH:mm', { locale: uk });
};

const formatDateTimeShort = (val) => {
  if (!val) return '';
  const d = new Date(val);
  if (isNaN(d.getTime())) return '';
  return formatDateFns(d, 'dd.MM.yyyy HH:mm', { locale: uk });
};

// Statuses for which actions (Edit / Cancel) must be hidden
const LOCKED_STATUSES = new Set(['Виконано', 'Скасовано']);

const formatDate = (val) => {
  if (!val) return '';
  const d = new Date(val);
  if (isNaN(d.getTime())) return '';
  const dd = String(d.getDate()).padStart(2, '0');
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  return `${dd}.${mm}`;
};

// Deterministic status color
const STATUS_COLORS = {
  'Створено':         { bg: '#EEF2FF', color: '#4338CA' },
  'В обробці':    { bg: '#FEF3C7', color: '#92400E' },
  'Очікує':       { bg: '#FEF3C7', color: '#92400E' },
  'Частково':     { bg: '#FFEDD5', color: '#9A3412' },
  'Виконано':   { bg: '#DCFCE7', color: '#166534' },
  'Завершено':    { bg: '#DCFCE7', color: '#166534' },
  'Скасовано':    { bg: '#FEE2E2', color: '#B91C1C' },
};
const getStatusStyle = (name) =>
  STATUS_COLORS[name] || { bg: '#F1F5F9', color: '#334155' };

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

const fieldLabelTinySx = {
  color: '#8A94A6',
  fontSize: '0.65rem',
  fontWeight: 800,
  textTransform: 'uppercase',
  letterSpacing: '0.04em',
  mb: 0.5,
};

// ============================================================
//   REQUEST CARD
// ============================================================
const RequestCard = React.forwardRef(({ request, isActive = false, onClick, onEdit, onCancel }, ref) => {
  const [anchorEl, setAnchorEl] = useState(null);
  const open = Boolean(anchorEl);
  const statusStyle = getStatusStyle(request.statusName);
  const actionsLocked = LOCKED_STATUSES.has(request.statusName);

  return (
    <Paper
      ref={ref}
      elevation={0}
      onClick={onClick}
      sx={{
        bgcolor: '#FFFFFF',
        borderRadius: '24px',
        p: 2.5,
        border: isActive ? '2px solid #3525CD' : '1px solid #EEF1F6',
        cursor: onClick ? 'pointer' : 'default',
        transition: 'all 0.15s ease',
        boxShadow: isActive ? '0px 12px 32px rgba(53, 37, 205, 0.18)' : 'none',
        '&:hover': onClick ? { borderColor: isActive ? '#3525CD' : '#CBD5E1' } : undefined,
        display: 'flex',
        flexDirection: 'column',
        gap: 1.5,
        minHeight: 220,
      }}
    >
      {/* Top row: number + actions */}
      <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 1 }}>
        <Box sx={{ minWidth: 0 }}>
          <Typography sx={{ ...fieldLabelTinySx, mb: 0.25 }}>№ заявки</Typography>
          <Typography sx={{ fontWeight: 800, fontSize: '1.05rem', color: '#151C22' }}>
            {request.number}
          </Typography>
          <Typography sx={{ color: '#3525CD', fontWeight: 700, fontSize: '0.95rem', mt: 0.5 }}>
            {formatCurrency(request.totalAmount)}
          </Typography>
          {request.createdAt && (
            <Typography sx={{ color: '#8A94A6', fontSize: '0.75rem', fontWeight: 500, mt: 0.5 }}>
              {formatDateTime(request.createdAt)}
            </Typography>
          )}
        </Box>
        {!actionsLocked && (
          <>
            <IconButton
              size="small"
              onClick={(e) => { e.stopPropagation(); setAnchorEl(e.currentTarget); }}
            >
              <MoreVertIcon sx={{ color: '#8A94A6' }} />
            </IconButton>
            <Menu
              anchorEl={anchorEl}
              open={open}
              onClose={() => setAnchorEl(null)}
              onClick={(e) => e.stopPropagation()}
              PaperProps={{ sx: { borderRadius: '12px', minWidth: 180 } }}
            >
              <MenuItem
                onClick={() => { setAnchorEl(null); onEdit?.(request); }}
                sx={{ fontSize: '0.9rem', fontWeight: 600 }}
              >
                Редагувати
              </MenuItem>
              <MenuItem
                onClick={() => { setAnchorEl(null); onCancel?.(request); }}
                sx={{ fontSize: '0.9rem', fontWeight: 600, color: '#EF4444' }}
              >
                Скасувати
              </MenuItem>
            </Menu>
          </>
        )}
      </Box>

      {/* Clinic / Supplier */}
      <Box sx={{ display: 'flex', gap: 3, minWidth: 0 }}>
        <Box sx={{ minWidth: 0, flex: '1 1 50%' }}>
          <Typography sx={fieldLabelTinySx}>Клініка</Typography>
          <Tooltip title={request.clinicName || ''} placement="top" arrow disableHoverListener={!request.clinicName}>
            <Typography
              sx={{
                fontSize: '0.85rem',
                fontWeight: 600,
                color: '#151C22',
                whiteSpace: 'nowrap',
                overflow: 'hidden',
                textOverflow: 'ellipsis',
                maxWidth: '100%',
              }}
            >
              {request.clinicName || '—'}
            </Typography>
          </Tooltip>
        </Box>
        <Box sx={{ minWidth: 0, flex: '1 1 50%' }}>
          <Typography sx={fieldLabelTinySx}>Постачальник</Typography>
          <Tooltip
            arrow
            placement="top"
            title={
              <Box sx={{ p: 0.5, maxWidth: 240 }}>
                <Typography sx={{ color: '#FFFFFF', fontSize: '0.78rem', mb: 0.5 }}>
                  <b>Номер телефону:</b> {request.supplierPhone || '—'}
                </Typography>
                <Typography sx={{ color: '#FFFFFF', fontSize: '0.78rem', whiteSpace: 'pre-line' }}>
                  <b>Адреса:</b> {request.supplierAddress || '—'}
                </Typography>
              </Box>
            }
          >
            <Typography
              onClick={(e) => e.stopPropagation()}
              sx={{
                fontSize: '0.85rem', fontWeight: 600, color: '#151C22',
                cursor: 'help',
                textDecoration: 'underline',
                textDecorationStyle: 'dotted',
                textDecorationColor: '#CBD5E1',
                textUnderlineOffset: '3px',
                display: 'inline-block',
                maxWidth: '100%',
                overflow: 'hidden',
                textOverflow: 'ellipsis',
                whiteSpace: 'nowrap',
              }}
            >
              {request.supplierName || '—'}
            </Typography>
          </Tooltip>
        </Box>
      </Box>

      {/* Progress */}
      <Box>
        <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 0.5 }}>
          <Typography sx={fieldLabelTinySx}>Прогрес</Typography>
          <Typography sx={{ fontSize: '0.8rem', fontWeight: 700, color: '#151C22' }}>
            {request.progress}%
          </Typography>
        </Box>
        <LinearProgress
          variant="determinate"
          value={Math.min(100, Math.max(0, Number(request.progress || 0)))}
          sx={{
            height: 6,
            borderRadius: 999,
            bgcolor: '#EEF1F6',
            '& .MuiLinearProgress-bar': { bgcolor: '#3525CD', borderRadius: 999 },
          }}
        />
      </Box>

      {/* Status pill */}
      <Box sx={{ display: 'flex', justifyContent: 'flex-end', mt: 'auto' }}>
        <Chip
          label={request.statusName || '—'}
          size="small"
          sx={{
            bgcolor: statusStyle.bg,
            color: statusStyle.color,
            fontWeight: 700,
            fontSize: '0.75rem',
            borderRadius: '999px',
            px: 0.5,
          }}
        />
      </Box>
    </Paper>
  );
});
RequestCard.displayName = 'RequestCard';

// ============================================================
//   DETAIL VIEW: REQUEST ITEMS TABLE
// ============================================================
const RequestItemsPanel = ({ items, isLoading }) => (
  <Paper elevation={0} sx={{ borderRadius: '20px', border: '1px solid #EEF1F6', overflow: 'hidden' }}>
    <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, px: 2.5, py: 2 }}>
      <ReceiptLongOutlinedIcon sx={{ color: '#3525CD', fontSize: 20 }} />
      <Typography sx={{ fontWeight: 800, color: '#151C22', fontSize: '1rem' }}>
        Позиції заявки
      </Typography>
    </Box>
    <Divider sx={{ borderColor: '#F1F5F9' }} />
    <TableContainer>
      <Table size="small">
        <TableHead>
          <TableRow sx={{ bgcolor: '#F8FAFC' }}>
            <TableCell sx={headCellSx}>Товар</TableCell>
            <TableCell sx={headCellSx} align="right">К-сть</TableCell>
            <TableCell sx={headCellSx} align="right">Ціна</TableCell>
            <TableCell sx={headCellSx} align="right">Сума</TableCell>
            <TableCell sx={headCellSx} align="center">Залишок</TableCell>
          </TableRow>
        </TableHead>
        <TableBody>
          {isLoading ? (
            <TableRow><TableCell colSpan={5} align="center" sx={{ py: 4, borderBottom: 'none' }}>
              <CircularProgress size={22} />
            </TableCell></TableRow>
          ) : items.length === 0 ? (
            <TableRow><TableCell colSpan={5} align="center" sx={{ py: 4, color: '#8A94A6', borderBottom: 'none' }}>
              Немає позицій
            </TableCell></TableRow>
          ) : items.map((it) => {
            const isFulfilled = it.remainingBalance <= 0;
            return (
              <TableRow key={it.id} hover>
                <TableCell sx={bodyCellSx}>
                  <Typography sx={{ fontWeight: 700, color: '#151C22', fontSize: '0.9rem' }}>
                    {it.name || '—'}
                  </Typography>
                  <Typography sx={{ color: '#8A94A6', fontSize: '0.75rem' }}>
                    {it.article ? `АРТ: ${it.article}` : ''}
                  </Typography>
                </TableCell>
                <TableCell sx={bodyCellSx} align="right">
                  {it.requestedQty} {it.unit || ''}
                </TableCell>
                <TableCell sx={bodyCellSx} align="right">
                  {formatCurrency(it.pricePerPack)}
                </TableCell>
                <TableCell sx={{ ...bodyCellSx, fontWeight: 700 }} align="right">
                  {formatCurrency(it.sum)}
                </TableCell>
                <TableCell sx={bodyCellSx} align="center">
                  <Chip
                    label={isFulfilled ? '0' : `${it.remainingBalance} ${it.unit || ''}`.trim()}
                    size="small"
                    sx={{
                      bgcolor: isFulfilled ? '#DCFCE7' : '#FFEDD5',
                      color: isFulfilled ? '#166534' : '#9A3412',
                      fontWeight: 700,
                      fontSize: '0.75rem',
                      borderRadius: '999px',
                      minWidth: 56,
                    }}
                  />
                </TableCell>
              </TableRow>
            );
          })}
        </TableBody>
      </Table>
    </TableContainer>
  </Paper>
);

const headCellSx = {
  color: '#8A94A6',
  fontSize: '0.7rem',
  fontWeight: 800,
  textTransform: 'uppercase',
  letterSpacing: '0.04em',
  borderBottom: 'none',
};

const bodyCellSx = {
  color: '#151C22',
  fontSize: '0.85rem',
  borderBottom: '1px solid #F1F5F9',
};

// ============================================================
//   DETAIL VIEW: DELIVERIES PANEL
// ============================================================
// 3-dots menu rendered in each delivery's AccordionSummary header.
// Wrapped to stop the click from toggling the accordion.
const DeliveryActionsMenu = ({ delivery, onEdit, onDelete }) => {
  const [anchorEl, setAnchorEl] = useState(null);
  const open = Boolean(anchorEl);
  return (
    <>
      <IconButton
        size="small"
        onClick={(e) => { e.stopPropagation(); setAnchorEl(e.currentTarget); }}
        sx={{ color: '#8A94A6', mr: 0.5 }}
      >
        <MoreVertIcon fontSize="small" />
      </IconButton>
      <Menu
        anchorEl={anchorEl}
        open={open}
        onClose={(e) => { e?.stopPropagation?.(); setAnchorEl(null); }}
        onClick={(e) => e.stopPropagation()}
        PaperProps={{ sx: { borderRadius: '12px', minWidth: 180 } }}
      >
        <MenuItem
          onClick={(e) => { e.stopPropagation(); setAnchorEl(null); onEdit?.(delivery); }}
          sx={{ fontSize: '0.9rem', fontWeight: 600 }}
        >
          Редагувати
        </MenuItem>
        <MenuItem
          onClick={(e) => { e.stopPropagation(); setAnchorEl(null); onDelete?.(delivery); }}
          sx={{ fontSize: '0.9rem', fontWeight: 600, color: '#EF4444' }}
        >
          Видалити
        </MenuItem>
      </Menu>
    </>
  );
};

const DeliveriesPanel = ({
  deliveries,
  isLoading,
  locked = false,
  onAdd,
  showActionsMenu = false,
  onEditDelivery,
  onDeleteDelivery,
}) => (
  <Paper elevation={0} sx={{ borderRadius: '20px', border: '1px solid #EEF1F6', p: 2.5 }}>
    <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', mb: 2 }}>
      <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
        <LocalShippingOutlinedIcon sx={{ color: '#EF4444', fontSize: 20 }} />
        <Typography sx={{ fontWeight: 800, color: '#151C22', fontSize: '1rem' }}>
          Поставки
        </Typography>
      </Box>
      {!locked && (
        <Button
          size="small"
          startIcon={<AddIcon />}
          sx={{
            bgcolor: '#3525CD',
            color: '#FFFFFF',
            borderRadius: '999px',
            textTransform: 'none',
            fontWeight: 700,
            px: 2,
            '&:hover': { bgcolor: '#2A1DB3' },
          }}
          onClick={() => onAdd?.()}
        >
          Нова поставка
        </Button>
      )}
    </Box>

    {isLoading ? (
      <Box sx={{ display: 'flex', justifyContent: 'center', py: 4 }}>
        <CircularProgress size={22} />
      </Box>
    ) : deliveries.length === 0 ? (
      <Typography sx={{ color: '#8A94A6', textAlign: 'center', py: 4, fontSize: '0.9rem' }}>
        Поставок ще немає
      </Typography>
    ) : (
      <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1.25 }}>
        {deliveries.map((d) => (
          <Accordion
            key={d.id}
            disableGutters
            elevation={0}
            sx={{
              borderRadius: '16px !important',
              border: '1px solid #EEF1F6',
              bgcolor: '#FFFFFF',
              '&:before': { display: 'none' },
              overflow: 'hidden',
            }}
          >
            <AccordionSummary
              expandIcon={<ExpandMoreIcon />}
              sx={{
                px: 2,
                '& .MuiAccordionSummary-content': { my: 1.25 },
              }}
            >
              <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', width: '100%', pr: 1, gap: 2 }}>
                <Box>
                  <Typography sx={{ fontWeight: 800, color: '#151C22', fontSize: '0.9rem' }}>
                    №{d.number}
                  </Typography>
                  <Typography sx={{ color: '#8A94A6', fontSize: '0.75rem' }}>
                    {formatDateTime(d.dateTime)}
                  </Typography>
                </Box>
                <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                  <Box sx={{ textAlign: 'right' }}>
                    <Typography sx={fieldLabelTinySx}>Сума</Typography>
                    <Typography sx={{ fontWeight: 800, color: '#3525CD', fontSize: '0.9rem' }}>
                      {formatCurrency(d.totalAmount)}
                    </Typography>
                  </Box>
                  {showActionsMenu && (
                    <DeliveryActionsMenu
                      delivery={d}
                      onEdit={onEditDelivery}
                      onDelete={onDeleteDelivery}
                    />
                  )}
                </Box>
              </Box>
            </AccordionSummary>
            <AccordionDetails sx={{ px: 2, pt: 0, pb: 2, bgcolor: '#F8FAFC' }}>
              <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1, pt: 1 }}>
                {d.items.map((it) => (
                  <Box
                    key={it.id}
                    sx={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      bgcolor: '#FFFFFF',
                      border: '1px solid #EEF1F6',
                      borderRadius: '12px',
                      px: 1.5,
                      py: 1,
                    }}
                  >
                    <Box>
                      <Typography sx={{ fontSize: '0.85rem', fontWeight: 700, color: '#151C22' }}>
                        {it.materialName || '—'}
                      </Typography>
                      <Typography sx={{ color: '#8A94A6', fontSize: '0.7rem' }}>
                        {it.article ? `АРТ: ${it.article}` : ''}
                      </Typography>
                    </Box>
                    <Chip
                      label={`${it.quantity} ${it.unit || ''}`.trim()}
                      size="small"
                      sx={{
                        bgcolor: '#DCFCE7',
                        color: '#166534',
                        fontWeight: 700,
                        fontSize: '0.75rem',
                        borderRadius: '999px',
                      }}
                    />
                  </Box>
                ))}
              </Box>
            </AccordionDetails>
          </Accordion>
        ))}
      </Box>
    )}
  </Paper>
);

// ============================================================
//   PAGE
// ============================================================
const SupplyRequestsPage = () => {
  const authUser = useSelector((s) => s.auth.user);
  const clinicId = authUser?.clinicId ?? authUser?.ClinicID ?? null;

  // Filters
  const [supplierId, setSupplierId] = useState('');
  const [statusIds, setStatusIds] = useState([]); // multi-select status IDs
  const [statusDefaultsApplied, setStatusDefaultsApplied] = useState(false);
  const [sortOrder, setSortOrder] = useState('desc'); // 'desc' | 'asc'
  const [startDate, setStartDate] = useState(null);
  const [endDate, setEndDate] = useState(null);
  const [page, setPage] = useState(1);
  const limit = 9;

  // Selection
  const [selectedRequestId, setSelectedRequestId] = useState(null);

  // Create / edit modal
  const [createModalOpen, setCreateModalOpen] = useState(false);
  const [editingRequestId, setEditingRequestId] = useState(null);

  // Cancel-confirmation dialog
  const [cancelTarget, setCancelTarget] = useState(null); // request object
  const [cancelError, setCancelError] = useState('');

  // Add-delivery modal
  const [deliveryModalOpen, setDeliveryModalOpen] = useState(false);
  const [editingDelivery, setEditingDelivery] = useState(null); // delivery object for edit mode

  // Delete-delivery confirmation
  const [deletingDelivery, setDeletingDelivery] = useState(null);
  const [deleteError, setDeleteError] = useState('');
  const [deleteSupplyDelivery, { isLoading: deletingDeliveryLoading }] =
    useDeleteSupplyDeliveryMutation();
  const [cancelSupplyRequest, { isLoading: cancelling }] = useCancelSupplyRequestMutation();

  // Reset page on filter change
  useEffect(() => { setPage(1); }, [supplierId, statusIds, startDate, endDate, sortOrder]);

  const startDateStr = useMemo(
    () => (startDate instanceof Date && !isNaN(startDate.getTime()) ? startDate.toISOString().slice(0, 10) : ''),
    [startDate],
  );
  const endDateStr = useMemo(
    () => (endDate instanceof Date && !isNaN(endDate.getTime()) ? endDate.toISOString().slice(0, 10) : ''),
    [endDate],
  );

  const { data: suppliers = [] } = useGetSupplySuppliersQuery();
  const { data: statuses = [] } = useGetSupplyStatusesQuery();

  // Apply default status filter once statuses are loaded: "Нова" + "Частково"
  useEffect(() => {
    if (statusDefaultsApplied) return;
    if (!Array.isArray(statuses) || statuses.length === 0) return;
    const defaults = statuses
      .filter((s) => s.name === 'Нова' || s.name === 'Створено' || s.name === 'Частково')
      .map((s) => s.id);
    if (defaults.length > 0) setStatusIds(defaults);
    setStatusDefaultsApplied(true);
  }, [statuses, statusDefaultsApplied]);

  const { data, isLoading, isFetching, isError } = useGetSupplyRequestsQuery(
    {
      clinicId,
      page,
      limit,
      supplierId: supplierId || undefined,
      statusIds: statusIds.length > 0 ? statusIds : undefined,
      startDate: startDateStr || undefined,
      endDate: endDateStr || undefined,
      sortBy: 'createdAt',
      order: sortOrder,
    },
    { skip: !clinicId },
  );

  const items = data?.items || [];
  const pagination = data?.pagination || { totalCount: 0, totalPages: 1, currentPage: 1 };
  const stats = data?.stats || { totalAll: 0, pending: 0 };

  const {
    data: detailsData,
    isFetching: detailsFetching,
  } = useGetSupplyRequestDetailsQuery(selectedRequestId, { skip: !selectedRequestId });

  const requestItems = detailsData?.requestItems || [];
  const deliveries = detailsData?.deliveries || [];

  // Slider scrolling
  const sliderRef = useRef(null);
  const cardRefs = useRef(new Map());
  const setCardRef = (id) => (el) => {
    if (el) cardRefs.current.set(id, el);
    else cardRefs.current.delete(id);
  };
  const scrollSlider = (dir) => {
    const el = sliderRef.current;
    if (!el) return;
    el.scrollBy({ left: dir === 'left' ? -360 : 360, behavior: 'smooth' });
  };

  // Auto-scroll the active card into view (centered) when selection changes
  useEffect(() => {
    if (!selectedRequestId) return;
    // Wait one frame so the card is mounted (especially right after entering detail view)
    const raf = requestAnimationFrame(() => {
      const node = cardRefs.current.get(selectedRequestId);
      if (node && typeof node.scrollIntoView === 'function') {
        node.scrollIntoView({ behavior: 'smooth', inline: 'center', block: 'nearest' });
      }
    });
    return () => cancelAnimationFrame(raf);
  }, [selectedRequestId, items.length]);

  return (
    <LocalizationProvider dateAdapter={AdapterDateFns} adapterLocale={uk}>
      <Box sx={{ p: { xs: 3, md: 4 }, bgcolor: '#F8FAFC', minHeight: '100vh' }}>
        {/* HEADER */}
        <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', mb: 3, flexWrap: 'wrap', gap: 2 }}>
          <Box>
            <Typography variant="h4" sx={{ fontWeight: 800, color: '#151C22', mb: 0.5 }}>
              Заявки на постачання
            </Typography>
            <Typography sx={{ color: '#8A94A6', fontSize: '0.95rem' }}>
              Всього: <Box component="span" sx={{ color: '#151C22', fontWeight: 700 }}>{stats.totalAll}</Box>
            </Typography>
          </Box>
          <Button
            variant="contained"
            startIcon={<AddIcon />}
            sx={{
              bgcolor: '#3525CD',
              borderRadius: '999px',
              px: 3,
              py: 1.25,
              textTransform: 'none',
              fontWeight: 700,
              boxShadow: '0px 8px 20px rgba(53, 37, 205, 0.25)',
              '&:hover': { bgcolor: '#2A1DB3' },
            }}
            onClick={() => { setEditingRequestId(null); setCreateModalOpen(true); }}
          >
            Нова заявка
          </Button>
        </Box>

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
          <Typography sx={{ fontWeight: 800, color: '#151C22', fontSize: '0.95rem', mr: 1 }}>
            Всі заявки
          </Typography>

          <DatePicker
            label="Період: від"
            value={startDate}
            onChange={setStartDate}
            format="dd.MM.yyyy"
            slotProps={{
              textField: { size: 'small', sx: { ...filterInputSx, width: 160, } },
            }}
            slots={{ openPickerIcon: CalendarMonthOutlinedIcon }}
          />
          <DatePicker
            label="до"
            value={endDate}
            onChange={setEndDate}
            format="dd.MM.yyyy"
            slotProps={{
              textField: { size: 'small', sx: { ...filterInputSx, width: 160, } },
            }}
          />

          <FormControl size="small" sx={{ minWidth: 200 }}>
            <Select
              value={supplierId}
              onChange={(e) => setSupplierId(e.target.value)}
              displayEmpty
              sx={filterInputSx}
              renderValue={(v) => {
                if (!v) return <Box sx={{ color: '#8A94A6' }}>Постачальник: Всі</Box>;
                const s = suppliers.find((x) => x.id === v);
                return `Постачальник: ${s?.name || ''}`;
              }}
            >
              <MenuItem value="">Всі постачальники</MenuItem>
              {suppliers.map((s) => (
                <MenuItem key={s.id} value={s.id}>{s.name}</MenuItem>
              ))}
            </Select>
          </FormControl>

          <FormControl size="small" sx={{ minWidth: 230 }}>
            <Select
              multiple
              value={statusIds}
              onChange={(e) => {
                const v = e.target.value;
                setStatusIds(typeof v === 'string' ? v.split(',').map(Number) : v);
              }}
              displayEmpty
              sx={filterInputSx}
              renderValue={(selected) => {
                if (!selected || selected.length === 0) {
                  return <Box sx={{ color: '#8A94A6' }}>Статус: Всі</Box>;
                }
                if (selected.length === statuses.length) {
                  return 'Статус: Всі';
                }
                const names = selected
                  .map((id) => statuses.find((s) => s.id === id)?.name)
                  .filter(Boolean);
                return `Статус: ${names.join(', ')}`;
              }}
              MenuProps={{ PaperProps: { sx: { borderRadius: '12px', mt: 0.5 } } }}
            >
              {statuses.map((s) => (
                <MenuItem key={s.id} value={s.id} sx={{ py: 0.25 }}>
                  <Checkbox
                    checked={statusIds.indexOf(s.id) > -1}
                    size="small"
                    sx={{ color: '#CBD5E1', '&.Mui-checked': { color: '#3525CD' } }}
                  />
                  <ListItemText primary={s.name} />
                </MenuItem>
              ))}
            </Select>
          </FormControl>

          <FormControl size="small" sx={{ minWidth: 230 }}>
            <Select
              value={sortOrder}
              onChange={(e) => setSortOrder(e.target.value)}
              sx={filterInputSx}
              renderValue={(v) =>
                `Сортування: ${v === 'asc' ? 'Від старіших до новіших' : 'Від новіших до старіших'}`
              }
              MenuProps={{ PaperProps: { sx: { borderRadius: '12px', mt: 0.5 } } }}
            >
              <MenuItem value="desc">Від новіших до старіших</MenuItem>
              <MenuItem value="asc">Від старіших до новіших</MenuItem>
            </Select>
          </FormControl>
        </Paper>

        {isError && (
          <Alert severity="error" sx={{ mb: 2 }}>
            Помилка завантаження заявок. Спробуйте оновити сторінку.
          </Alert>
        )}

        {/* ====================== STATE 1: GRID ====================== */}
        {!selectedRequestId && (
          <>
            {(isLoading || isFetching) && items.length === 0 ? (
              <Box sx={{ display: 'flex', justifyContent: 'center', py: 8 }}>
                <CircularProgress />
              </Box>
            ) : items.length === 0 ? (
              <Paper elevation={0} sx={{ p: 6, textAlign: 'center', borderRadius: '20px', bgcolor: '#FFFFFF', color: '#8A94A6' }}>
                Заявки не знайдено
              </Paper>
            ) : (
              <Grid container spacing={2.5}>
                {items.map((req) => (
                  <Grid key={req.id} size={{ xs: 12, sm: 6, md: 4 }}>
                    <RequestCard
                      request={req}
                      onClick={() => setSelectedRequestId(req.id)}
                      onEdit={(r) => { setEditingRequestId(r.id); setCreateModalOpen(true); }}
                      onCancel={(r) => { setCancelTarget(r); setCancelError(''); }}
                    />
                  </Grid>
                ))}
              </Grid>
            )}

            <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mt: 3, flexWrap: 'wrap', gap: 1 }}>
              <Typography sx={{ color: '#8A94A6', fontSize: '0.85rem' }}>
                Показано <Box component="span" sx={{ fontWeight: 700, color: '#151C22' }}>{items.length}</Box>
                {' з '}
                <Box component="span" sx={{ fontWeight: 700, color: '#151C22' }}>{pagination.totalCount}</Box>
                {' елементів'}
              </Typography>
              <Pagination
                count={pagination.totalPages}
                page={pagination.currentPage}
                onChange={(e, val) => setPage(val)}
                shape="rounded"
                sx={{
                  '& .MuiPaginationItem-root': { fontWeight: 600, borderRadius: '10px' },
                  '& .Mui-selected': { bgcolor: '#3525CD !important', color: '#FFFFFF' },
                }}
              />
            </Box>
          </>
        )}

        {/* ====================== STATE 2: DETAIL ====================== */}
        {selectedRequestId && (
          <>
            {/* HORIZONTAL SLIDER */}
            <Box sx={{ position: 'relative', mb: 3 }}>
              <Box
                ref={sliderRef}
                sx={{
                  display: 'flex',
                  gap: 2,
                  overflowX: 'auto',
                  scrollBehavior: 'smooth',
                  pb: 1,
                  '&::-webkit-scrollbar': { display: 'none' },
                  msOverflowStyle: 'none',
                  scrollbarWidth: 'none',
                }}
              >
                {items.map((req) => (
                  <Box key={req.id} sx={{ flex: '0 0 320px', minWidth: 320 }}>
                    <RequestCard
                      ref={setCardRef(req.id)}
                      request={req}
                      isActive={req.id === selectedRequestId}
                      onClick={() => setSelectedRequestId(req.id)}
                      onEdit={(r) => { setEditingRequestId(r.id); setCreateModalOpen(true); }}
                      onCancel={(r) => { setCancelTarget(r); setCancelError(''); }}
                    />
                  </Box>
                ))}
              </Box>

              {/* Scroll arrows */}
              <Box sx={{ display: 'flex', justifyContent: 'flex-end', gap: 1, mt: 1.5 }}>
                <IconButton
                  onClick={() => scrollSlider('left')}
                  sx={{
                    bgcolor: '#FFFFFF',
                    border: '1px solid #EEF1F6',
                    width: 36, height: 36,
                    '&:hover': { bgcolor: '#F8FAFC' },
                  }}
                >
                  <ChevronLeftIcon />
                </IconButton>
                <IconButton
                  onClick={() => scrollSlider('right')}
                  sx={{
                    bgcolor: '#FFFFFF',
                    border: '1px solid #EEF1F6',
                    width: 36, height: 36,
                    '&:hover': { bgcolor: '#F8FAFC' },
                  }}
                >
                  <ChevronRightIcon />
                </IconButton>
                <Button
                  onClick={() => setSelectedRequestId(null)}
                  size="small"
                  sx={{
                    color: '#475569',
                    textTransform: 'none',
                    fontWeight: 700,
                    ml: 1,
                  }}
                >
                  Закрити деталі
                </Button>
              </Box>
            </Box>

            {/* SPLIT DETAIL VIEW */}
            <Grid container spacing={2.5}>
              <Grid size={{ xs: 12, md: 6 }}>
                <RequestItemsPanel items={requestItems} isLoading={detailsFetching} />
              </Grid>
              <Grid size={{ xs: 12, md: 6 }}>
                <DeliveriesPanel
                  deliveries={deliveries}
                  isLoading={detailsFetching}
                  locked={LOCKED_STATUSES.has(detailsData?.request?.statusName)}
                  onAdd={() => { setEditingDelivery(null); setDeliveryModalOpen(true); }}
                  showActionsMenu={detailsData?.request?.statusName === 'Частково'}
                  onEditDelivery={(d) => { setEditingDelivery(d); setDeliveryModalOpen(true); }}
                  onDeleteDelivery={(d) => { setDeletingDelivery(d); setDeleteError(''); }}
                />
              </Grid>
            </Grid>
          </>
        )}

        <CreateSupplyRequestModal
          open={createModalOpen}
          onClose={() => { setCreateModalOpen(false); setEditingRequestId(null); }}
          defaultClinicId={clinicId}
          requestId={editingRequestId}
          onCreated={(res) => {
            if (res?.id) setSelectedRequestId(res.id);
          }}
        />
        <AddDeliveryModal
          isOpen={deliveryModalOpen}
          onClose={() => { setDeliveryModalOpen(false); setEditingDelivery(null); }}
          requestDetails={detailsData}
          initialDeliveryData={editingDelivery}
        />

        {/* Delete-delivery confirmation */}
        <Dialog
          open={Boolean(deletingDelivery)}
          onClose={() => { if (!deletingDeliveryLoading) { setDeletingDelivery(null); setDeleteError(''); } }}
          PaperProps={{ sx: { borderRadius: '20px', minWidth: 460 } }}
        >
          <DialogTitle sx={{ fontWeight: 800 }}>
            Видалення поставки {deletingDelivery?.number ? `№ ${deletingDelivery.number}` : ''}
          </DialogTitle>
          <DialogContent>
            <DialogContentText sx={{ color: '#475569' }}>
              Ви впевнені, що хочете видалити цю поставку? Товари будуть списані з поточних залишків складу.
            </DialogContentText>
            {deleteError && (
              <Alert severity="error" sx={{ mt: 2 }}>{deleteError}</Alert>
            )}
          </DialogContent>
          <DialogActions sx={{ px: 3, pb: 2 }}>
            <Button
              onClick={() => { if (!deletingDeliveryLoading) { setDeletingDelivery(null); setDeleteError(''); } }}
              disabled={deletingDeliveryLoading}
              sx={{ color: '#475569', textTransform: 'none', fontWeight: 700 }}
            >
              Назад
            </Button>
            <Button
              variant="contained"
              disabled={deletingDeliveryLoading}
              onClick={async () => {
                if (!deletingDelivery) return;
                setDeleteError('');
                try {
                  await deleteSupplyDelivery({
                    id: deletingDelivery.id,
                    supplyRequestId: detailsData?.request?.id,
                  }).unwrap();
                  setDeletingDelivery(null);
                } catch (err) {
                  const msg = err?.data?.message || 'Не вдалося видалити поставку';
                  setDeleteError(Array.isArray(msg) ? msg.join('; ') : String(msg));
                }
              }}
              startIcon={deletingDeliveryLoading ? <CircularProgress size={16} sx={{ color: '#FFF' }} /> : null}
              sx={{
                bgcolor: '#EF4444', color: '#FFF', borderRadius: '999px', px: 3,
                textTransform: 'none', fontWeight: 700,
                '&:hover': { bgcolor: '#DC2626' },
              }}
            >
              {deletingDeliveryLoading ? 'Видалення...' : 'Видалити'}
            </Button>
          </DialogActions>
        </Dialog>
        {/* Cancel/Delete confirmation */}
        <Dialog
          open={Boolean(cancelTarget)}
          onClose={() => { if (!cancelling) { setCancelTarget(null); setCancelError(''); } }}
          PaperProps={{ sx: { borderRadius: '20px', minWidth: 420 } }}
        >
          <DialogTitle sx={{ fontWeight: 800 }}>
            Скасування заявки {cancelTarget?.number ? `№ ${cancelTarget.number}` : ''}
          </DialogTitle>
          <DialogContent>
            <DialogContentText sx={{ color: '#475569' }}>
              Ви впевнені, що хочете скасувати цю заявку? Статус заявки буде змінено на «Скасовано». Цю дію неможливо відмінити.
            </DialogContentText>
            {cancelError && (
              <Alert severity="error" sx={{ mt: 2 }}>{cancelError}</Alert>
            )}
          </DialogContent>
          <DialogActions sx={{ px: 3, pb: 2 }}>
            <Button
              onClick={() => { if (!cancelling) { setCancelTarget(null); setCancelError(''); } }}
              disabled={cancelling}
              sx={{ color: '#475569', textTransform: 'none', fontWeight: 700 }}
            >
              Назад
            </Button>
            <Button
              variant="contained"
              disabled={cancelling}
              onClick={async () => {
                if (!cancelTarget) return;
                setCancelError('');
                try {
                  await cancelSupplyRequest(cancelTarget.id).unwrap();
                  if (selectedRequestId === cancelTarget.id) setSelectedRequestId(null);
                  setCancelTarget(null);
                } catch (err) {
                  const msg = err?.data?.message || 'Не вдалося скасувати заявку';
                  setCancelError(Array.isArray(msg) ? msg.join('; ') : String(msg));
                }
              }}
              startIcon={cancelling ? <CircularProgress size={16} sx={{ color: '#FFF' }} /> : null}
              sx={{
                bgcolor: '#EF4444', color: '#FFF', borderRadius: '999px', px: 3,
                textTransform: 'none', fontWeight: 700,
                '&:hover': { bgcolor: '#DC2626' },
              }}
            >
              {cancelling ? 'Скасування...' : 'Скасувати заявку'}
            </Button>
          </DialogActions>
        </Dialog>
      </Box>
    </LocalizationProvider>
  );
};

export default SupplyRequestsPage;
