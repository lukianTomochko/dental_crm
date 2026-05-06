import React, { useState, useEffect, useMemo } from 'react';
import {
  Dialog, DialogContent, Box, Grid, Typography, TextField, Button,
  IconButton, Select, MenuItem, FormControl, Table, TableBody, TableCell,
  TableContainer, TableHead, TableRow, Chip, Autocomplete, Alert, Collapse,
  CircularProgress, Divider, Paper, InputAdornment,
} from '@mui/material';
import AddIcon from '@mui/icons-material/Add';
import DeleteOutlinedIcon from '@mui/icons-material/DeleteOutlined';
import ArrowBackIosNewIcon from '@mui/icons-material/ArrowBackIosNew';
import Inventory2OutlinedIcon from '@mui/icons-material/Inventory2Outlined';

import {
  useGetSupplySuppliersQuery,
  useGetSupplyClinicsQuery,
  useSearchSupplyMaterialsQuery,
  useCreateSupplyRequestMutation,
  useUpdateSupplyRequestMutation,
  useGetSupplyRequestDetailsQuery,
  useGetInventoryCategoriesQuery,
  useGetInventoryManufacturersQuery,
  useGetInventoryPackagingTypesQuery,
  useGetInventoryBaseUnitsQuery,
  useCreateMaterialMutation,
} from '../../features/api/apiSlice';

// =====================
//   STYLES
// =====================
const fieldLabelSx = {
  color: '#8A94A6',
  fontSize: '0.7rem',
  fontWeight: 800,
  textTransform: 'uppercase',
  letterSpacing: '0.04em',
  mb: 0.75,
};

const inputSx = {
  bgcolor: '#FFFFFF',
  borderRadius: '12px',
  '& .MuiOutlinedInput-root': { borderRadius: '12px', bgcolor: '#FFFFFF' },
  '& .MuiOutlinedInput-notchedOutline': { borderColor: '#E2E8F0' },
  '&:hover .MuiOutlinedInput-notchedOutline': { borderColor: '#CBD5E1' },
  '& .Mui-focused .MuiOutlinedInput-notchedOutline': { borderColor: '#3525CD' },
};

const FieldLabel = ({ children }) => (
  <Typography sx={fieldLabelSx}>{children}</Typography>
);

const sectionLabelSx = {
  color: '#8A94A6',
  fontSize: '0.75rem',
  fontWeight: 700,
  mb: 1,
};

const cardSx = {
  bgcolor: '#FFFFFF',
  borderRadius: '20px',
  border: '1px solid #EEF1F6',
  p: 2.5,
};

// =====================
//   COMPONENT
// =====================
const emptyNewSupplier = {
  name: '', address: '', phone: '', country: '', city: '',
};

const emptyNewMaterial = {
  article: '', name: '', categoryId: '', manufacturerId: '',
  packagingTypeId: '', baseUnitId: '', packQuantity: '', description: '',
  orderQty: '', orderPrice: '',
};

const CreateSupplyRequestModal = ({ open, onClose, onCreated, defaultClinicId = null, requestId = null }) => {
  const isEditMode = Boolean(requestId);
  // ---- Top state ----
  const [selectedClinicId, setSelectedClinicId] = useState('');
  const [selectedSupplierId, setSelectedSupplierId] = useState('');
  const [orderItems, setOrderItems] = useState([]);
  const [error, setError] = useState('');

  // ---- New supplier inline ----
  const [isAddingNewSupplier, setIsAddingNewSupplier] = useState(false);
  const [newSupplierData, setNewSupplierData] = useState(emptyNewSupplier);

  // ---- New material inline ----
  const [isAddingNewMaterial, setIsAddingNewMaterial] = useState(false);
  const [newMaterialData, setNewMaterialData] = useState(emptyNewMaterial);

  // ---- Dictionaries ----
  const { data: clinics = [] } = useGetSupplyClinicsQuery(undefined, { skip: !open });
  const { data: suppliers = [] } = useGetSupplySuppliersQuery(undefined, { skip: !open });
  const { data: categories = [] } = useGetInventoryCategoriesQuery(undefined, { skip: !open });
  const { data: manufacturers = [] } = useGetInventoryManufacturersQuery(undefined, { skip: !open });
  const { data: packagingTypes = [] } = useGetInventoryPackagingTypesQuery(undefined, { skip: !open });
  const { data: baseUnits = [] } = useGetInventoryBaseUnitsQuery(undefined, { skip: !open });

  // ---- Material search (for "+ Додати позицію" rows) ----
  const [materialSearch, setMaterialSearch] = useState('');
  const { data: materialsFound = [], isFetching: searching } =
    useSearchSupplyMaterialsQuery(materialSearch, { skip: !open });

  // ---- Mutations ----
  const [createMaterial, { isLoading: creatingMaterial }] = useCreateMaterialMutation();
  const [createSupplyRequest, { isLoading: creating }] = useCreateSupplyRequestMutation();
  const [updateSupplyRequest, { isLoading: updating }] = useUpdateSupplyRequestMutation();
  const saving = creating || updating;

  // ---- Load existing request when editing ----
  const { data: existingDetails, isFetching: loadingExisting } =
    useGetSupplyRequestDetailsQuery(requestId, { skip: !open || !requestId });

  // ---- Reset on open / close (always clear UI state when (re)opening) ----
  useEffect(() => {
    if (!open) return;
    setIsAddingNewSupplier(false);
    setNewSupplierData(emptyNewSupplier);
    setIsAddingNewMaterial(false);
    setNewMaterialData(emptyNewMaterial);
    setError('');
    setMaterialSearch('');
    if (!isEditMode) {
      setSelectedClinicId(defaultClinicId || '');
      setSelectedSupplierId('');
      setOrderItems([]);
    }
  }, [open, defaultClinicId, isEditMode, requestId]);

  // ---- Prefill state once existing details arrive (edit mode) ----
  useEffect(() => {
    if (!open || !isEditMode) return;
    if (!existingDetails?.request) return;
    const r = existingDetails.request;
    setSelectedClinicId(r.clinicId || '');
    setSelectedSupplierId(r.supplierId || '');
    setIsAddingNewSupplier(false);
    const items = (existingDetails.requestItems || []).map((it) => ({
      _key: `existing-${it.id}`,
      materialId: it.materialId,
      name: it.name,
      article: it.article,
      unit: it.unit,
      qty: it.requestedQty,
      price: it.pricePerPack,
    }));
    setOrderItems(items);
  }, [open, isEditMode, existingDetails]);

  // ---- Derived ----
  const selectedManufacturer = useMemo(
    () => manufacturers.find((m) => m.id === newMaterialData.manufacturerId) || null,
    [manufacturers, newMaterialData.manufacturerId],
  );

  const totalSum = useMemo(
    () => orderItems.reduce((s, it) => s + (Number(it.qty || 0) * Number(it.price || 0)), 0),
    [orderItems],
  );

  // ---- Order item helpers ----
  const addEmptyRow = () => {
    setOrderItems((rows) => [
      ...rows,
      { _key: Date.now() + Math.random(), materialId: '', name: '', article: '', unit: '', qty: '', price: '' },
    ]);
  };

  const updateRow = (key, patch) => {
    setOrderItems((rows) => rows.map((r) => (r._key === key ? { ...r, ...patch } : r)));
  };

  const removeRow = (key) => {
    setOrderItems((rows) => rows.filter((r) => r._key !== key));
  };

  // ---- New material — submit ----
  const handleAddNewMaterialToRequest = async () => {
    setError('');
    const { name, orderQty, orderPrice } = newMaterialData;
    if (!name.trim()) { setError('Назва матеріалу є обовʼязковою'); return; }
    if (!selectedClinicId) { setError('Спочатку оберіть клініку'); return; }
    if (!Number(orderQty) || Number(orderQty) <= 0) { setError('Кількість має бути > 0'); return; }
    if (orderPrice === '' || Number(orderPrice) < 0) { setError('Вкажіть ціну'); return; }

    try {
      const result = await createMaterial({
        clinicId: selectedClinicId,
        article: newMaterialData.article.trim() || undefined,
        name: name.trim(),
        description: newMaterialData.description.trim() || undefined,
        packQuantity: newMaterialData.packQuantity !== '' ? Number(newMaterialData.packQuantity) : undefined,
        packagingTypeId: newMaterialData.packagingTypeId || undefined,
        manufacturerId: newMaterialData.manufacturerId || undefined,
        categoryId: newMaterialData.categoryId || undefined,
        baseUnitId: newMaterialData.baseUnitId || undefined,
        initialQuantity: 0,
      }).unwrap();

      const unitName = baseUnits.find((u) => u.id === newMaterialData.baseUnitId)?.name || '';
      setOrderItems((rows) => [
        ...rows,
        {
          _key: Date.now() + Math.random(),
          materialId: result.materialId,
          name: name.trim(),
          article: newMaterialData.article.trim(),
          unit: unitName,
          qty: Number(orderQty),
          price: Number(orderPrice),
        },
      ]);
      setIsAddingNewMaterial(false);
      setNewMaterialData(emptyNewMaterial);
    } catch (err) {
      const msg = err?.data?.message || 'Не вдалося створити матеріал';
      setError(Array.isArray(msg) ? msg.join('; ') : String(msg));
    }
  };

  // ---- Save request ----
  const handleSaveRequest = async () => {
    setError('');
    if (!selectedClinicId) { setError('Оберіть клініку'); return; }
    if (!isAddingNewSupplier && !selectedSupplierId) { setError('Оберіть постачальника'); return; }
    if (isAddingNewSupplier && !newSupplierData.name.trim()) {
      setError('Введіть назву нового постачальника');
      return;
    }
    const validItems = orderItems.filter((r) => r.materialId);
    if (validItems.length === 0) { setError('Додайте хоча б одну позицію'); return; }
    for (const r of validItems) {
      if (!Number(r.qty) || Number(r.qty) <= 0) { setError('Усі позиції повинні мати кількість > 0'); return; }
      if (r.price === '' || Number(r.price) < 0) { setError('Усі позиції повинні мати ціну'); return; }
    }

    try {
      const payload = {
        clinicId: Number(selectedClinicId),
        supplierId: isAddingNewSupplier ? null : Number(selectedSupplierId),
        newSupplier: isAddingNewSupplier
          ? {
              name: newSupplierData.name.trim(),
              address: newSupplierData.address.trim(),
              phone: newSupplierData.phone.trim(),
              country: newSupplierData.country.trim(),
              city: newSupplierData.city.trim(),
            }
          : null,
        items: validItems.map((r) => ({
          materialId: Number(r.materialId),
          quantity: Number(r.qty),
          price: Number(r.price),
        })),
      };
      const res = isEditMode
        ? await updateSupplyRequest({ id: requestId, data: payload }).unwrap()
        : await createSupplyRequest(payload).unwrap();
      onCreated?.(res);
      onClose?.();
    } catch (err) {
      const msg = err?.data?.message || 'Не вдалося зберегти заявку';
      setError(Array.isArray(msg) ? msg.join('; ') : String(msg));
    }
  };

  return (
    <Dialog
      open={open}
      onClose={saving ? undefined : onClose}
      maxWidth="lg"
      fullWidth
      PaperProps={{ sx: { borderRadius: '24px', bgcolor: '#F3F6F9', p: 0 } }}
    >
      <DialogContent sx={{ p: { xs: 2.5, md: 4 } }}>
        {/* ===== HEADER ===== */}
        <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 3 }}>
          <Typography sx={{ fontWeight: 800, fontSize: '1.25rem', color: '#151C22' }}>
            {isEditMode ? 'Редагування заявки' : 'Нова заявка'}
          </Typography>
          <Chip
            label={`Статус: ${existingDetails?.request?.statusName || (isEditMode ? '—' : 'Нова')}`}
            size="small"
            sx={{
              bgcolor: '#E5E7EB', color: '#374151',
              fontWeight: 700, fontSize: '0.75rem', borderRadius: '999px',
            }}
          />
        </Box>

        <Collapse in={!!error} sx={{ mb: error ? 2 : 0 }}>
          <Alert severity="error" onClose={() => setError('')}>{error}</Alert>
        </Collapse>

        {/* ===== CLINIC ===== */}
        <Box sx={{ mb: 2 }}>
          <FieldLabel>Клініка</FieldLabel>
          <FormControl fullWidth size="small">
            <Select
              value={selectedClinicId}
              onChange={(e) => setSelectedClinicId(e.target.value)}
              displayEmpty
              sx={inputSx}
              renderValue={(v) => {
                if (!v) return <Box sx={{ color: '#8A94A6' }}>Оберіть клініку</Box>;
                return clinics.find((c) => c.id === v)?.name || '';
              }}
            >
              <MenuItem value="">—</MenuItem>
              {clinics.map((c) => (
                <MenuItem key={c.id} value={c.id}>{c.name}</MenuItem>
              ))}
            </Select>
          </FormControl>
        </Box>

        {/* ===== SUPPLIER ===== */}
        <Box sx={{ mb: 2 }}>
          <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 0.75 }}>
            <Typography sx={fieldLabelSx}>Постачальник</Typography>
            {!isAddingNewSupplier ? (
              <Button
                size="small"
                onClick={() => { setIsAddingNewSupplier(true); setSelectedSupplierId(''); }}
                sx={{ color: '#3525CD', textTransform: 'none', fontWeight: 700, fontSize: '0.8rem' }}
              >
                + Новий постачальник
              </Button>
            ) : (
              <Button
                size="small"
                startIcon={<ArrowBackIosNewIcon sx={{ fontSize: 12 }} />}
                onClick={() => { setIsAddingNewSupplier(false); setNewSupplierData(emptyNewSupplier); }}
                sx={{ color: '#3525CD', textTransform: 'none', fontWeight: 700, fontSize: '0.8rem' }}
              >
                Вибрати існуючого
              </Button>
            )}
          </Box>

          {!isAddingNewSupplier ? (
            <FormControl fullWidth size="small">
              <Select
                value={selectedSupplierId}
                onChange={(e) => setSelectedSupplierId(e.target.value)}
                displayEmpty
                sx={inputSx}
                renderValue={(v) => {
                  if (!v) return <Box sx={{ color: '#8A94A6' }}>Оберіть постачальника</Box>;
                  return suppliers.find((s) => s.id === v)?.name || '';
                }}
              >
                <MenuItem value="">—</MenuItem>
                {suppliers.map((s) => (
                  <MenuItem key={s.id} value={s.id}>{s.name}</MenuItem>
                ))}
              </Select>
            </FormControl>
          ) : (
            <Paper elevation={0} sx={cardSx}>
              <Typography sx={{ fontWeight: 800, color: '#151C22', mb: 2, fontSize: '0.95rem' }}>
                Реєстрація постачальника
              </Typography>
              <Grid container spacing={2}>
                <Grid size={{ xs: 12, md: 6 }}>
                  <FieldLabel>Назва</FieldLabel>
                  <TextField
                    fullWidth size="small" placeholder="Dental ТОВ"
                    value={newSupplierData.name}
                    onChange={(e) => setNewSupplierData((d) => ({ ...d, name: e.target.value }))}
                    sx={inputSx}
                  />
                </Grid>
                <Grid size={{ xs: 12, md: 6 }}>
                  <FieldLabel>Адреса</FieldLabel>
                  <TextField
                    fullWidth size="small" placeholder="вул. Степана Бандери, 21"
                    value={newSupplierData.address}
                    onChange={(e) => setNewSupplierData((d) => ({ ...d, address: e.target.value }))}
                    sx={inputSx}
                  />
                </Grid>
                <Grid size={{ xs: 12, md: 4 }}>
                  <FieldLabel>Номер телефону</FieldLabel>
                  <TextField
                    fullWidth size="small" placeholder="+380 ..."
                    value={newSupplierData.phone}
                    onChange={(e) => setNewSupplierData((d) => ({ ...d, phone: e.target.value }))}
                    sx={inputSx}
                  />
                </Grid>
                <Grid size={{ xs: 12, md: 4 }}>
                  <FieldLabel>Країна</FieldLabel>
                  <TextField
                    fullWidth size="small" placeholder="Україна"
                    value={newSupplierData.country}
                    onChange={(e) => setNewSupplierData((d) => ({ ...d, country: e.target.value }))}
                    sx={inputSx}
                  />
                </Grid>
                <Grid size={{ xs: 12, md: 4 }}>
                  <FieldLabel>Місто</FieldLabel>
                  <TextField
                    fullWidth size="small" placeholder="Львів"
                    value={newSupplierData.city}
                    onChange={(e) => setNewSupplierData((d) => ({ ...d, city: e.target.value }))}
                    sx={inputSx}
                  />
                </Grid>
              </Grid>
            </Paper>
          )}
        </Box>

        {/* ===== ORDER ITEMS TABLE ===== */}
        <Paper elevation={0} sx={{ ...cardSx, p: 0, overflow: 'hidden', mb: 2 }}>
          <TableContainer>
            <Table size="small">
              <TableHead>
                <TableRow sx={{ bgcolor: '#F8FAFC' }}>
                  <TableCell sx={headSx}>Матеріал</TableCell>
                  <TableCell sx={headSx} align="center">Од. вим.</TableCell>
                  <TableCell sx={headSx} align="right">Кількість</TableCell>
                  <TableCell sx={headSx} align="right">Ціна за од.</TableCell>
                  <TableCell sx={headSx} align="right">Сума</TableCell>
                  <TableCell sx={headSx} align="center">Дії</TableCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {orderItems.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={6} align="center" sx={{ py: 4, color: '#8A94A6', borderBottom: 'none' }}>
                      Поки немає позицій. Додайте першу нижче.
                    </TableCell>
                  </TableRow>
                ) : orderItems.map((row) => {
                  const sum = Number(row.qty || 0) * Number(row.price || 0);
                  return (
                    <TableRow key={row._key}>
                      <TableCell sx={bodySx}>
                        {row.materialId ? (
                          <Box>
                            <Typography sx={{ fontWeight: 700, color: '#151C22', fontSize: '0.9rem' }}>
                              {row.name}
                            </Typography>
                            {row.article && (
                              <Typography sx={{ color: '#8A94A6', fontSize: '0.7rem' }}>
                                АРТ: {row.article}
                              </Typography>
                            )}
                          </Box>
                        ) : (
                          <Autocomplete
                            size="small"
                            options={materialsFound}
                            loading={searching}
                            getOptionLabel={(o) => o?.name || ''}
                            isOptionEqualToValue={(o, v) => o.id === v.id}
                            onInputChange={(_, val) => setMaterialSearch(val)}
                            onChange={(_, val) => {
                              if (val) {
                                updateRow(row._key, {
                                  materialId: val.id,
                                  name: val.name,
                                  article: val.article,
                                  unit: val.unit,
                                });
                              }
                            }}
                            renderInput={(params) => (
                              <TextField
                                {...params}
                                placeholder="Композит"
                                sx={inputSx}
                              />
                            )}
                          />
                        )}
                      </TableCell>
                      <TableCell sx={bodySx} align="center">
                        {row.unit || '—'}
                      </TableCell>
                      <TableCell sx={bodySx} align="right">
                        <TextField
                          size="small"
                          value={row.qty}
                          onChange={(e) => updateRow(row._key, { qty: e.target.value.replace(/[^0-9]/g, '') })}
                          placeholder="0"
                          sx={{ ...inputSx, width: 80 }}
                          inputProps={{ style: { textAlign: 'right' } }}
                        />
                      </TableCell>
                      <TableCell sx={bodySx} align="right">
                        <TextField
                          size="small"
                          value={row.price}
                          onChange={(e) => updateRow(row._key, { price: e.target.value.replace(/[^0-9.]/g, '') })}
                          placeholder="0.00"
                          sx={{ ...inputSx, width: 100 }}
                          inputProps={{ style: { textAlign: 'right' } }}
                        />
                      </TableCell>
                      <TableCell sx={{ ...bodySx, fontWeight: 800, color: '#3525CD' }} align="right">
                        {sum.toLocaleString('uk-UA')} грн
                      </TableCell>
                      <TableCell sx={bodySx} align="center">
                        <IconButton size="small" onClick={() => removeRow(row._key)}>
                          <DeleteOutlinedIcon sx={{ fontSize: 20, color: '#8A94A6' }} />
                        </IconButton>
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          </TableContainer>
          <Box sx={{
            display: 'flex', justifyContent: 'space-between', alignItems: 'center',
            px: 2, py: 1.5, borderTop: '1px solid #F1F5F9', flexWrap: 'wrap', gap: 1,
          }}>
            <Button
              onClick={addEmptyRow}
              sx={{ color: '#3525CD', textTransform: 'none', fontWeight: 700, fontSize: '0.85rem' }}
              startIcon={<AddIcon />}
            >
              Додати позицію
            </Button>
            <Button
              onClick={() => setIsAddingNewMaterial(true)}
              sx={{ color: '#3525CD', textTransform: 'none', fontWeight: 700, fontSize: '0.85rem' }}
              startIcon={<Inventory2OutlinedIcon />}
            >
              Створити новий матеріал
            </Button>
          </Box>
        </Paper>

        {/* ===== NEW MATERIAL INLINE FORM ===== */}
        <Collapse in={isAddingNewMaterial}>
          <Paper elevation={0} sx={{ ...cardSx, mb: 2 }}>
            <Typography sx={{ fontWeight: 800, color: '#151C22', mb: 2, fontSize: '0.95rem' }}>
              Додавання нового матеріалу до довідника
            </Typography>
            <Grid container spacing={2}>
              <Grid size={{ xs: 12, sm: 6, md: 3 }}>
                <FieldLabel>Артикул</FieldLabel>
                <TextField fullWidth size="small" placeholder="ART-XXXX"
                  value={newMaterialData.article}
                  onChange={(e) => setNewMaterialData((d) => ({ ...d, article: e.target.value }))}
                  sx={inputSx} />
              </Grid>
              <Grid size={{ xs: 12, sm: 6, md: 3 }}>
                <FieldLabel>Назва матеріалу</FieldLabel>
                <TextField fullWidth size="small" placeholder="Назва"
                  value={newMaterialData.name}
                  onChange={(e) => setNewMaterialData((d) => ({ ...d, name: e.target.value }))}
                  sx={inputSx} />
              </Grid>
              <Grid size={{ xs: 12, sm: 6, md: 3 }}>
                <FieldLabel>Категорія</FieldLabel>
                <FormControl fullWidth size="small">
                  <Select
                    value={newMaterialData.categoryId}
                    onChange={(e) => setNewMaterialData((d) => ({ ...d, categoryId: e.target.value }))}
                    displayEmpty
                    sx={inputSx}
                    renderValue={(v) => v
                      ? categories.find((c) => c.id === v)?.name
                      : <Box sx={{ color: '#8A94A6' }}>Категорія</Box>}
                  >
                    <MenuItem value="">—</MenuItem>
                    {categories.map((c) => <MenuItem key={c.id} value={c.id}>{c.name}</MenuItem>)}
                  </Select>
                </FormControl>
              </Grid>
              <Grid size={{ xs: 12, sm: 6, md: 3 }}>
                <FieldLabel>Виробник</FieldLabel>
                <FormControl fullWidth size="small">
                  <Select
                    value={newMaterialData.manufacturerId}
                    onChange={(e) => setNewMaterialData((d) => ({ ...d, manufacturerId: e.target.value }))}
                    displayEmpty
                    sx={inputSx}
                    renderValue={(v) => v
                      ? manufacturers.find((m) => m.id === v)?.name
                      : <Box sx={{ color: '#8A94A6' }}>Виробник</Box>}
                  >
                    <MenuItem value="">—</MenuItem>
                    {manufacturers.map((m) => <MenuItem key={m.id} value={m.id}>{m.name}</MenuItem>)}
                  </Select>
                </FormControl>
              </Grid>

              <Grid size={{ xs: 12, sm: 6, md: 3 }}>
                <FieldLabel>Тип упаковки</FieldLabel>
                <FormControl fullWidth size="small">
                  <Select
                    value={newMaterialData.packagingTypeId}
                    onChange={(e) => setNewMaterialData((d) => ({ ...d, packagingTypeId: e.target.value }))}
                    displayEmpty
                    sx={inputSx}
                    renderValue={(v) => v
                      ? packagingTypes.find((p) => p.id === v)?.name
                      : <Box sx={{ color: '#8A94A6' }}>Тип</Box>}
                  >
                    <MenuItem value="">—</MenuItem>
                    {packagingTypes.map((p) => <MenuItem key={p.id} value={p.id}>{p.name}</MenuItem>)}
                  </Select>
                </FormControl>
              </Grid>
              <Grid size={{ xs: 12, sm: 6, md: 3 }}>
                <FieldLabel>Одиниця виміру</FieldLabel>
                <FormControl fullWidth size="small">
                  <Select
                    value={newMaterialData.baseUnitId}
                    onChange={(e) => setNewMaterialData((d) => ({ ...d, baseUnitId: e.target.value }))}
                    displayEmpty
                    sx={inputSx}
                    renderValue={(v) => v
                      ? baseUnits.find((u) => u.id === v)?.name
                      : <Box sx={{ color: '#8A94A6' }}>Од.</Box>}
                  >
                    <MenuItem value="">—</MenuItem>
                    {baseUnits.map((u) => <MenuItem key={u.id} value={u.id}>{u.name}</MenuItem>)}
                  </Select>
                </FormControl>
              </Grid>
              <Grid size={{ xs: 12, sm: 6, md: 3 }}>
                <FieldLabel>К-сть в уп.</FieldLabel>
                <TextField fullWidth size="small" placeholder="0"
                  value={newMaterialData.packQuantity}
                  onChange={(e) => setNewMaterialData((d) => ({ ...d, packQuantity: e.target.value.replace(/[^0-9]/g, '') }))}
                  sx={inputSx} />
              </Grid>
              <Grid size={{ xs: 12, sm: 6, md: 3 }}>
                <FieldLabel>Країна виробництва</FieldLabel>
                <TextField fullWidth size="small" disabled
                  value={selectedManufacturer?.countryName || ''}
                  placeholder="—"
                  sx={{
                    ...inputSx,
                    '& .MuiInputBase-input.Mui-disabled': { WebkitTextFillColor: '#151C22', color: '#151C22' },
                  }} />
              </Grid>

              <Grid size={{ xs: 12 }}>
                <FieldLabel>Опис матеріалу</FieldLabel>
                <TextField fullWidth multiline minRows={2} maxRows={3}
                  value={newMaterialData.description}
                  onChange={(e) => setNewMaterialData((d) => ({ ...d, description: e.target.value }))}
                  sx={inputSx} />
              </Grid>
            </Grid>

            {/* ORDER PARAMS */}
            <Box sx={{ mt: 2.5, pt: 2, borderTop: '1px dashed #CBD5E1' }}>
              <Typography sx={{ ...sectionLabelSx, color: '#3525CD', textTransform: 'uppercase', letterSpacing: '0.04em', fontSize: '0.7rem', fontWeight: 800, mb: 1.5 }}>
                Параметри замовлення:
              </Typography>
              <Box sx={{ display: 'flex', gap: 2, alignItems: 'center', flexWrap: 'wrap' }}>
                <Box>
                  <FieldLabel>Кількість</FieldLabel>
                  <TextField size="small" placeholder="0"
                    value={newMaterialData.orderQty}
                    onChange={(e) => setNewMaterialData((d) => ({ ...d, orderQty: e.target.value.replace(/[^0-9]/g, '') }))}
                    sx={{ ...inputSx, width: 120 }} />
                </Box>
                <Box>
                  <FieldLabel>Ціна за од.</FieldLabel>
                  <TextField size="small" placeholder="0.00"
                    value={newMaterialData.orderPrice}
                    onChange={(e) => setNewMaterialData((d) => ({ ...d, orderPrice: e.target.value.replace(/[^0-9.]/g, '') }))}
                    sx={{ ...inputSx, width: 160 }}
                    InputProps={{ endAdornment: <InputAdornment position="end">грн</InputAdornment> }} />
                </Box>
                <Box sx={{ flex: 1, display: 'flex', justifyContent: 'flex-end', gap: 1.5 }}>
                  <Button
                    onClick={() => { setIsAddingNewMaterial(false); setNewMaterialData(emptyNewMaterial); }}
                    sx={{ color: '#475569', textTransform: 'none', fontWeight: 700 }}
                    disabled={creatingMaterial}
                  >
                    Скасувати додавання
                  </Button>
                  <Button
                    onClick={handleAddNewMaterialToRequest}
                    variant="contained"
                    disabled={creatingMaterial}
                    startIcon={creatingMaterial ? <CircularProgress size={16} sx={{ color: '#FFF' }} /> : <AddIcon />}
                    sx={{
                      bgcolor: '#3525CD', color: '#FFF', borderRadius: '999px', px: 3,
                      textTransform: 'none', fontWeight: 700,
                      '&:hover': { bgcolor: '#2A1DB3' },
                    }}
                  >
                    Додати в заявку
                  </Button>
                </Box>
              </Box>
            </Box>
          </Paper>
        </Collapse>

        {/* ===== FOOTER ===== */}
        <Divider sx={{ my: 2, borderColor: '#E2E8F0' }} />
        <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 1.5 }}>
          <Typography sx={{ fontWeight: 800, color: '#151C22', fontSize: '1rem' }}>
            Разом:{' '}
            <Box component="span" sx={{ color: '#3525CD' }}>
              {totalSum.toLocaleString('uk-UA')} грн
            </Box>
          </Typography>
          <Box sx={{ display: 'flex', gap: 1.5 }}>
            <Button
              onClick={onClose}
              disabled={saving}
              sx={{ color: '#475569', textTransform: 'none', fontWeight: 700 }}
            >
              Скасувати
            </Button>
            <Button
              onClick={handleSaveRequest}
              variant="contained"
              disabled={saving}
              startIcon={saving ? <CircularProgress size={16} sx={{ color: '#FFF' }} /> : null}
              sx={{
                bgcolor: '#3525CD', color: '#FFF', borderRadius: '999px', px: 4, py: 1.25,
                textTransform: 'none', fontWeight: 700,
                boxShadow: '0px 8px 20px rgba(53, 37, 205, 0.25)',
                '&:hover': { bgcolor: '#2A1DB3' },
              }}
            >
              {saving ? 'Збереження...' : (isEditMode ? 'Оновити' : 'Зберегти')}
            </Button>
          </Box>
        </Box>
      </DialogContent>
    </Dialog>
  );
};

const headSx = {
  color: '#8A94A6',
  fontSize: '0.7rem',
  fontWeight: 800,
  textTransform: 'uppercase',
  letterSpacing: '0.04em',
  borderBottom: 'none',
};
const bodySx = {
  color: '#151C22',
  fontSize: '0.85rem',
  borderBottom: '1px solid #F1F5F9',
};

export default CreateSupplyRequestModal;
