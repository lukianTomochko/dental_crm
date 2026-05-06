import React, { useState, useMemo, useEffect } from 'react';
import { useSelector } from 'react-redux';
import {
  Box, Typography, Button, TextField, InputAdornment, Select, MenuItem,
  Paper, Table, TableBody, TableCell, TableContainer, TableHead, TableRow,
  Pagination, CircularProgress, Alert, Chip, IconButton, Menu, Tooltip,
  FormControl, Dialog, DialogTitle, DialogContent, DialogContentText, DialogActions,
  Snackbar,
} from '@mui/material';
import SearchIcon from '@mui/icons-material/Search';
import AddIcon from '@mui/icons-material/Add';
import InfoOutlinedIcon from '@mui/icons-material/InfoOutlined';
import MoreVertIcon from '@mui/icons-material/MoreVert';
import CloseIcon from '@mui/icons-material/Close';
import Inventory2OutlinedIcon from '@mui/icons-material/Inventory2Outlined';
import LocalShippingOutlinedIcon from '@mui/icons-material/LocalShippingOutlined';
import PaymentsOutlinedIcon from '@mui/icons-material/PaymentsOutlined';

import {
  useGetInventoryStockQuery,
  useGetInventoryCategoriesQuery,
  useGetInventoryManufacturersQuery,
  useDeleteMaterialMutation,
} from '../features/api/apiSlice';
import MaterialModal from '../components/Modals/MaterialModal';

// =====================
//   HELPERS
// =====================
const useDebouncedValue = (value, delay = 400) => {
  const [debounced, setDebounced] = useState(value);
  useEffect(() => {
    const t = setTimeout(() => setDebounced(value), delay);
    return () => clearTimeout(t);
  }, [value, delay]);
  return debounced;
};

const formatCurrency = (val) => {
  const num = Number(val || 0);
  return `₴${num.toLocaleString('uk-UA', { minimumFractionDigits: 0, maximumFractionDigits: 0 })}`;
};

// Pill colors — deterministic per category id
const CATEGORY_PALETTE = [
  { bg: '#EDE9FE', color: '#5B21B6' }, // фіолетовий
  { bg: '#FCE7F3', color: '#BE185D' }, // рожевий
  { bg: '#FEF3C7', color: '#92400E' }, // янтарний
  { bg: '#DCFCE7', color: '#166534' }, // зелений
  { bg: '#DBEAFE', color: '#1E40AF' }, // блакитний
  { bg: '#FEE2E2', color: '#B91C1C' }, // червоний
  { bg: '#E0F2FE', color: '#0369A1' }, // sky
  { bg: '#F1F5F9', color: '#334155' }, // slate
];
const getCategoryStyle = (id) => {
  if (id == null) return CATEGORY_PALETTE[7];
  return CATEGORY_PALETTE[Number(id) % CATEGORY_PALETTE.length];
};

// =====================
//   STYLES
// =====================
const filterInputSx = {
  bgcolor: '#F0F4F8',
  borderRadius: '14px',
  '& .MuiOutlinedInput-notchedOutline': { border: 'none' },
  '&:hover .MuiOutlinedInput-notchedOutline': { border: 'none' },
  '&.Mui-focused .MuiOutlinedInput-notchedOutline': { border: '2px solid #3525CD' },
};

const headCellSx = {
  color: '#8A94A6',
  fontSize: '0.7rem',
  fontWeight: 800,
  textTransform: 'uppercase',
  letterSpacing: '0.04em',
  borderBottom: 'none',
  py: 2,
};

const bodyCellSx = {
  color: '#151C22',
  fontSize: '0.9rem',
  borderBottom: '1px solid #F1F5F9',
  py: 2,
};

// =====================
//   STAT WIDGET
// =====================
const StatWidget = ({ title, value, Icon, iconBg, iconColor, accentBg, accentBorder }) => (
  <Paper
    elevation={0}
    sx={{
      flex: 1,
      bgcolor: accentBg,
      border: `1px solid ${accentBorder}`,
      borderRadius: '24px',
      p: 3,
      display: 'flex',
      alignItems: 'center',
      gap: 2.5,
    }}
  >
    <Box
      sx={{
        width: 56, height: 56, borderRadius: '16px',
        bgcolor: iconBg, color: iconColor,
        display: 'flex', alignItems: 'center', justifyContent: 'center',
        flexShrink: 0,
      }}
    >
      <Icon sx={{ fontSize: 28 }} />
    </Box>
    <Box>
      <Typography sx={{ color: '#8A94A6', fontSize: '0.75rem', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.04em', mb: 0.5 }}>
        {title}
      </Typography>
      <Typography sx={{ color: '#151C22', fontSize: '1.6rem', fontWeight: 800, lineHeight: 1.1 }}>
        {value}
      </Typography>
    </Box>
  </Paper>
);

// =====================
//   ROW ACTIONS MENU
// =====================
const RowActionsMenu = ({ onEdit, onDelete }) => {
  const [anchorEl, setAnchorEl] = useState(null);
  const open = Boolean(anchorEl);
  const close = () => setAnchorEl(null);
  return (
    <>
      <IconButton size="small" onClick={(e) => setAnchorEl(e.currentTarget)}>
        <MoreVertIcon sx={{ color: '#8A94A6' }} />
      </IconButton>
      <Menu
        anchorEl={anchorEl}
        open={open}
        onClose={close}
        anchorOrigin={{ vertical: 'bottom', horizontal: 'right' }}
        transformOrigin={{ vertical: 'top', horizontal: 'right' }}
        PaperProps={{
          sx: {
            borderRadius: '14px',
            boxShadow: '0px 12px 32px rgba(15,23,42,0.12)',
            minWidth: 180,
            pt: 0,
            position: 'relative',
          },
        }}
      >
        <Box sx={{ display: 'flex', justifyContent: 'flex-end', px: 1, pt: 1 }}>
          <IconButton size="small" onClick={close} sx={{ color: '#8A94A6' }}>
            <CloseIcon sx={{ fontSize: 16 }} />
          </IconButton>
        </Box>
        <MenuItem
          onClick={() => { onEdit?.(); close(); }}
          sx={{ fontSize: '0.9rem', fontWeight: 600, color: '#151C22' }}
        >
          Редагувати
        </MenuItem>
        <MenuItem
          onClick={() => { onDelete?.(); close(); }}
          sx={{ fontSize: '0.9rem', fontWeight: 600, color: '#EF4444' }}
        >
          Видалити
        </MenuItem>
      </Menu>
    </>
  );
};

// =====================
//   MATERIAL NAME CELL (with tooltip)
// =====================
const MaterialNameCell = ({ name, description, packQuantity, packFormat }) => {
  const tooltipContent = (
    <Box sx={{ p: 0.5, maxWidth: 260 }}>
      <Typography sx={{ fontWeight: 700, color: '#dcdae0', fontSize: '0.9rem', mb: 1 }}>
        Додаткова інформація
      </Typography>
      <Typography sx={{ color: '#dad3e8', fontSize: '0.8rem', mb: 1 }}>
        <b>Опис матеріалу:</b><br />
        {description || '—'}
      </Typography>
      <Typography sx={{ color: '#dad3e8', fontSize: '0.8rem', mb: 1 }}>
        <b>Кількість в упаковці:</b><br />
        {packQuantity ? `${packQuantity} ${packFormat || ''}`.trim() : '—'}
      </Typography>
      <Typography sx={{ color: '#dad3e8', fontSize: '0.8rem' }}>
        <b>Формат упаковки:</b><br />
        {packFormat || '—'}
      </Typography>
    </Box>
  );
  return (
    <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, }}>
      <Typography sx={{ color: '#151C22', fontSize: '0.9rem', fontWeight: 600 }}>{name}</Typography>
      <Tooltip
        title={tooltipContent}
        arrow
        placement="right"
        componentsProps={{
          tooltip: {
            sx: {
              bgcolor: '#FFFFFF',
              color: '#151C22',
              boxShadow: '0px 12px 32px rgba(15, 23, 42, 0.18)',
              borderRadius: '12px',
              border: '1px solid #EEF1F6',
              p: 1.5,
              maxWidth: 'unset',
            },
          },
          arrow: { sx: { color: '#FFFFFF' } },
        }}
      >
        <InfoOutlinedIcon sx={{ color: '#8A94A6', fontSize: 18, cursor: 'help' }} />
      </Tooltip>
    </Box>
  );
};

// =====================
//   PAGE
// =====================
const InventoryPage = () => {
  const authUser = useSelector((state) => state.auth.user);
  const clinicId = authUser?.clinicId ?? authUser?.ClinicID ?? null;

  // Filters
  const [searchInput, setSearchInput] = useState('');
  const search = useDebouncedValue(searchInput, 400);
  const [stockMin, setStockMin] = useState('');
  const [stockMax, setStockMax] = useState('');
  const [categoryId, setCategoryId] = useState('');
  const [manufacturer, setManufacturer] = useState('');
  const [page, setPage] = useState(1);
  const limit = 10;

  // Reset page on filter change
  useEffect(() => { setPage(1); }, [search, stockMin, stockMax, categoryId, manufacturer]);

  // Modal + delete state
  const [modalOpen, setModalOpen] = useState(false);
  const [modalMode, setModalMode] = useState('create');
  const [editingMaterial, setEditingMaterial] = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleteError, setDeleteError] = useState('');
  const [toast, setToast] = useState({ open: false, message: '', severity: 'success' });

  const [deleteMaterial, { isLoading: isDeleting }] = useDeleteMaterialMutation();

  const openCreateModal = () => {
    setModalMode('create');
    setEditingMaterial(null);
    setModalOpen(true);
  };
  const openEditModal = (item) => {
    setModalMode('edit');
    setEditingMaterial(item);
    setModalOpen(true);
  };
  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleteError('');
    try {
      await deleteMaterial(deleteTarget.materialId).unwrap();
      setDeleteTarget(null);
      setToast({ open: true, message: 'Матеріал видалено', severity: 'success' });
    } catch (err) {
      const msg = err?.data?.message || 'Не вдалося видалити матеріал';
      setDeleteError(Array.isArray(msg) ? msg.join('; ') : String(msg));
    }
  };

  const { data: categories = [] } = useGetInventoryCategoriesQuery();
  const { data: manufacturers = [] } = useGetInventoryManufacturersQuery();

  const { data, isLoading, isFetching, isError } = useGetInventoryStockQuery(
    {
      clinicId,
      page,
      limit,
      search,
      stockMin: stockMin || undefined,
      stockMax: stockMax || undefined,
      categoryId: categoryId || undefined,
      manufacturer: manufacturer || undefined,
    },
    { skip: !clinicId },
  );

  const items = data?.items || [];
  const pagination = data?.pagination || { totalCount: 0, totalPages: 1, currentPage: 1 };
  const stats = data?.stats || { totalUniqueItems: 0, usedThisMonth: 0, deliveriesLast30Days: 0, totalValue: 0 };

  const showingFrom = items.length > 0 ? (pagination.currentPage - 1) * limit + 1 : 0;
  const showingTo = items.length > 0 ? showingFrom + items.length - 1 : 0;

  return (
    <Box sx={{ p: { xs: 3, md: 4 }, bgcolor: '#FFFFFF', minHeight: '100vh' }}>
      {/* HEADER */}
      <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', mb: 4, flexWrap: 'wrap', gap: 2 }}>
        <Box>
          <Typography variant="h4" sx={{ fontWeight: 800, color: '#151C22', mb: 0.5 }}>
            Склад: Поточні залишки
          </Typography>
          <Typography sx={{ color: '#8A94A6', fontSize: '0.95rem' }}>
            Всього найменувань: <Box component="span" sx={{ color: '#151C22', fontWeight: 700 }}>{stats.totalUniqueItems}</Box>
          </Typography>
        </Box>
        <Button
          variant="contained"
          startIcon={<AddIcon />}
          onClick={openCreateModal}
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
        >
          Додати матеріал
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
          gap: 2,
          alignItems: 'center',
          flexWrap: 'wrap',
        }}
      >
        <TextField
          placeholder="Пошук за назвою або артикулом..."
          value={searchInput}
          onChange={(e) => setSearchInput(e.target.value)}
          size="small"
          sx={{ ...filterInputSx, flex: '2 1 280px' }}
          InputProps={{
            startAdornment: (
              <InputAdornment position="start">
                <SearchIcon sx={{ color: '#8A94A6' }} />
              </InputAdornment>
            ),
          }}
        />
        <Box sx={{ display: 'flex', gap: 1, flex: '1 1 200px', alignItems: 'center' }}>
          <Typography sx={{ color: '#8A94A6', fontSize: '0.8rem', fontWeight: 600, whiteSpace: 'nowrap' }}>
            Залишок:
          </Typography>
          <TextField
            placeholder="від"
            value={stockMin}
            onChange={(e) => setStockMin(e.target.value.replace(/[^0-9.]/g, ''))}
            size="small"
            sx={{ ...filterInputSx, width: 80 }}
          />
          <TextField
            placeholder="до"
            value={stockMax}
            onChange={(e) => setStockMax(e.target.value.replace(/[^0-9.]/g, ''))}
            size="small"
            sx={{ ...filterInputSx, width: 80 }}
          />
        </Box>
        <FormControl size="small" sx={{ flex: '1 1 180px', minWidth: 160 }}>
          <Select
            value={categoryId}
            onChange={(e) => setCategoryId(e.target.value)}
            displayEmpty
            sx={filterInputSx}
            renderValue={(v) => {
              if (!v) return <Box sx={{ color: '#8A94A6' }}>Категорія: Всі</Box>;
              const cat = categories.find(c => c.id === v);
              return `Категорія: ${cat?.name || ''}`;
            }}
          >
            <MenuItem value="">Всі категорії</MenuItem>
            {categories.map(c => (
              <MenuItem key={c.id} value={c.id}>{c.name}</MenuItem>
            ))}
          </Select>
        </FormControl>
        <FormControl size="small" sx={{ flex: '1 1 180px', minWidth: 160 }}>
          <Select
            value={manufacturer}
            onChange={(e) => setManufacturer(e.target.value)}
            displayEmpty
            sx={filterInputSx}
            renderValue={(v) => v ? `Виробник: ${v}` : <Box sx={{ color: '#8A94A6' }}>Виробник: Всі</Box>}
          >
            <MenuItem value="">Всі виробники</MenuItem>
            {manufacturers.map(m => (
              <MenuItem key={m.id} value={m.name}>{m.name}</MenuItem>
            ))}
          </Select>
        </FormControl>
      </Paper>

      {/* TABLE */}
      <Paper
        elevation={0}
        sx={{
          borderRadius: '20px',
          border: '1px solid #EEF1F6',
          overflow: 'hidden',
          mb: 3,
        }}
      >
        {isError && (
          <Alert severity="error" sx={{ m: 2 }}>
            Помилка завантаження даних. Спробуйте оновити сторінку.
          </Alert>
        )}

        <TableContainer>
          <Table>
            <TableHead>
              <TableRow sx={{ bgcolor: '#F8FAFC' }}>
                <TableCell sx={headCellSx}>Артикул</TableCell>
                <TableCell sx={headCellSx}>Назва матеріалу</TableCell>
                <TableCell sx={headCellSx}>Категорія</TableCell>
                <TableCell sx={headCellSx}>Од. вим.</TableCell>
                <TableCell sx={headCellSx} align="right">Залишок</TableCell>
                <TableCell sx={headCellSx}>Виробник</TableCell>
                <TableCell sx={headCellSx} align="center">Дії</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {(isLoading || isFetching) && items.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={7} align="center" sx={{ py: 6, borderBottom: 'none' }}>
                    <CircularProgress />
                  </TableCell>
                </TableRow>
              ) : items.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={7} align="center" sx={{ py: 6, borderBottom: 'none', color: '#8A94A6' }}>
                    Матеріали не знайдено
                  </TableCell>
                </TableRow>
              ) : (
                items.map((item) => {
                  const catStyle = getCategoryStyle(item.categoryId);
                  return (
                    <TableRow key={item.id} hover>
                      <TableCell sx={{ ...bodyCellSx, fontWeight: 600, color: '#464555' }}>
                        {item.article || '—'}
                      </TableCell>
                      <TableCell sx={bodyCellSx}>
                        <MaterialNameCell
                          name={item.name}
                          description={item.description}
                          packQuantity={item.packQuantity}
                          packFormat={item.packFormat}
                        />
                      </TableCell>
                      <TableCell sx={bodyCellSx}>
                        {item.categoryName ? (
                          <Chip
                            label={item.categoryName}
                            size="small"
                            sx={{
                              bgcolor: catStyle.bg,
                              color: catStyle.color,
                              fontWeight: 700,
                              fontSize: '0.75rem',
                              borderRadius: '999px',
                              px: 0.5,
                            }}
                          />
                        ) : '—'}
                      </TableCell>
                      <TableCell sx={bodyCellSx}>{item.unitOfMeasure || '—'}</TableCell>
                      <TableCell sx={{ ...bodyCellSx, fontWeight: 800, fontSize: '1rem' }} align="right">
                        {item.quantityOnHand}
                      </TableCell>
                      <TableCell sx={bodyCellSx}>{item.manufacturer || '—'}</TableCell>
                      <TableCell sx={bodyCellSx} align="center">
                        <RowActionsMenu
                          onEdit={() => openEditModal(item)}
                          onDelete={() => { setDeleteError(''); setDeleteTarget(item); }}
                        />
                      </TableCell>
                    </TableRow>
                  );
                })
              )}
            </TableBody>
          </Table>
        </TableContainer>

        {/* PAGINATION FOOTER */}
        <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', p: 2, flexWrap: 'wrap', gap: 1 }}>
          <Typography sx={{ color: '#8A94A6', fontSize: '0.85rem' }}>
            Показано <Box component="span" sx={{ fontWeight: 700, color: '#151C22' }}>{showingFrom}-{showingTo}</Box>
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
      </Paper>

      {/* STATS WIDGETS */}
      <Box sx={{ display: 'flex', gap: 2.5, flexWrap: 'wrap' }}>
        <StatWidget
          title="Витрачено матеріалів за місяць"
          value={Number(stats.usedThisMonth || 0).toLocaleString('uk-UA')}
          Icon={Inventory2OutlinedIcon}
          iconBg="rgba(99, 102, 241, 0.12)"
          iconColor="#4F46E5"
          accentBg="#F5F3FF"
          accentBorder="#E9E5FF"
        />
        <StatWidget
          title="Поставки за 30 днів"
          value={stats.deliveriesLast30Days}
          Icon={LocalShippingOutlinedIcon}
          iconBg="rgba(14, 165, 233, 0.12)"
          iconColor="#0284C7"
          accentBg="#F0F9FF"
          accentBorder="#DDEAF7"
        />
        <StatWidget
          title="Загальна вартість складу"
          value={formatCurrency(stats.totalValue)}
          Icon={PaymentsOutlinedIcon}
          iconBg="rgba(16, 185, 129, 0.12)"
          iconColor="#059669"
          accentBg="#F0FDF4"
          accentBorder="#D9F0E1"
        />
      </Box>

      {/* MATERIAL MODAL */}
      <MaterialModal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        mode={modalMode}
        material={editingMaterial}
        onSaved={() => {
          setToast({
            open: true,
            message: modalMode === 'edit' ? 'Матеріал оновлено' : 'Матеріал додано',
            severity: 'success',
          });
        }}
      />

      {/* DELETE CONFIRMATION */}
      <Dialog
        open={!!deleteTarget}
        onClose={() => !isDeleting && setDeleteTarget(null)}
        PaperProps={{ sx: { borderRadius: '20px', minWidth: 420 } }}
      >
        <DialogTitle sx={{ fontWeight: 800, color: '#151C22' }}>
          Видалення матеріалу
        </DialogTitle>
        <DialogContent>
          <DialogContentText sx={{ color: '#475569', mb: deleteError ? 1.5 : 0 }}>
            Ви впевнені, що хочете видалити матеріал{' '}
            <Box component="span" sx={{ fontWeight: 700, color: '#151C22' }}>
              «{deleteTarget?.name}»
            </Box>
            ? Цю дію не можна скасувати.
          </DialogContentText>
          {deleteError && (
            <Alert severity="error" sx={{ mt: 1.5 }}>{deleteError}</Alert>
          )}
        </DialogContent>
        <DialogActions sx={{ px: 3, pb: 2.5 }}>
          <Button
            onClick={() => setDeleteTarget(null)}
            disabled={isDeleting}
            sx={{ color: '#475569', textTransform: 'none', fontWeight: 700 }}
          >
            Скасувати
          </Button>
          <Button
            onClick={handleConfirmDelete}
            disabled={isDeleting}
            variant="contained"
            sx={{
              bgcolor: '#EF4444',
              borderRadius: '999px',
              px: 3,
              textTransform: 'none',
              fontWeight: 700,
              '&:hover': { bgcolor: '#DC2626' },
            }}
            startIcon={isDeleting ? <CircularProgress size={16} sx={{ color: '#FFFFFF' }} /> : null}
          >
            {isDeleting ? 'Видалення...' : 'Видалити'}
          </Button>
        </DialogActions>
      </Dialog>

      {/* TOAST */}
      <Snackbar
        open={toast.open}
        autoHideDuration={3500}
        onClose={() => setToast((t) => ({ ...t, open: false }))}
        anchorOrigin={{ vertical: 'bottom', horizontal: 'right' }}
      >
        <Alert
          severity={toast.severity}
          onClose={() => setToast((t) => ({ ...t, open: false }))}
          sx={{ borderRadius: '12px' }}
        >
          {toast.message}
        </Alert>
      </Snackbar>
    </Box>
  );
};

export default InventoryPage;
