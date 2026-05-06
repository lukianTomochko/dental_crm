import React, { useState, useEffect, useMemo } from 'react';
import { useSelector } from 'react-redux';
import {
  Dialog, DialogContent, Box, Grid, TextField, Typography, Button,
  Select, MenuItem, FormControl, Alert, Collapse, CircularProgress,
} from '@mui/material';

import {
  useGetInventoryCategoriesQuery,
  useGetInventoryManufacturersQuery,
  useGetInventoryPackagingTypesQuery,
  useGetInventoryBaseUnitsQuery,
  useCreateMaterialMutation,
  useUpdateMaterialMutation,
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
  '& .MuiOutlinedInput-root': {
    borderRadius: '12px',
    bgcolor: '#FFFFFF',
  },
  '& .MuiOutlinedInput-notchedOutline': { borderColor: '#E2E8F0' },
  '&:hover .MuiOutlinedInput-notchedOutline': { borderColor: '#CBD5E1' },
  '& .Mui-focused .MuiOutlinedInput-notchedOutline': { borderColor: '#3525CD' },
};

const FieldLabel = ({ children }) => (
  <Typography sx={fieldLabelSx}>{children}</Typography>
);

// =====================
//   COMPONENT
// =====================
const MaterialModal = ({ open, onClose, mode = 'create', material = null, onSaved }) => {
  const isEdit = mode === 'edit';
  const authUser = useSelector((s) => s.auth.user);
  const clinicId = authUser?.clinicId ?? authUser?.ClinicID ?? null;

  // Dictionaries
  const { data: categories = [] } = useGetInventoryCategoriesQuery(undefined, { skip: !open });
  const { data: manufacturers = [] } = useGetInventoryManufacturersQuery(undefined, { skip: !open });
  const { data: packagingTypes = [] } = useGetInventoryPackagingTypesQuery(undefined, { skip: !open });
  const { data: baseUnits = [] } = useGetInventoryBaseUnitsQuery(undefined, { skip: !open });

  // Form state
  const [article, setArticle] = useState('');
  const [name, setName] = useState('');
  const [categoryId, setCategoryId] = useState('');
  const [manufacturerId, setManufacturerId] = useState('');
  const [packagingTypeId, setPackagingTypeId] = useState('');
  const [baseUnitId, setBaseUnitId] = useState('');
  const [packQuantity, setPackQuantity] = useState('');
  const [description, setDescription] = useState('');
  const [initialQuantity, setInitialQuantity] = useState('');
  const [error, setError] = useState('');

  const [createMaterial, { isLoading: isCreating }] = useCreateMaterialMutation();
  const [updateMaterial, { isLoading: isUpdating }] = useUpdateMaterialMutation();
  const isLoading = isCreating || isUpdating;

  // Populate / reset form when modal opens
  useEffect(() => {
    if (!open) return;
    setError('');
    if (isEdit && material) {
      setArticle(material.article || '');
      setName(material.name || '');
      setCategoryId(material.categoryId || '');
      setManufacturerId(material.manufacturerId || '');
      setPackagingTypeId(material.packagingTypeId || '');
      setBaseUnitId(material.baseUnitId || '');
      setPackQuantity(material.packQuantity != null ? String(material.packQuantity) : '');
      setDescription(material.description || '');
      setInitialQuantity('');
    } else {
      setArticle('');
      setName('');
      setCategoryId('');
      setManufacturerId('');
      setPackagingTypeId('');
      setBaseUnitId('');
      setPackQuantity('');
      setDescription('');
      setInitialQuantity('');
    }
  }, [open, isEdit, material]);

  // Country derived from selected manufacturer
  const selectedManufacturer = useMemo(
    () => manufacturers.find((m) => m.id === manufacturerId) || null,
    [manufacturers, manufacturerId],
  );
  const countryName = selectedManufacturer?.countryName || '';

  const handleSave = async () => {
    setError('');
    if (!name.trim()) {
      setError('Назва матеріалу є обовʼязковою');
      return;
    }
    const basePayload = {
      article: article.trim() || undefined,
      name: name.trim(),
      description: description.trim() || undefined,
      packQuantity: packQuantity !== '' ? Number(packQuantity) : undefined,
      packagingTypeId: packagingTypeId || undefined,
      manufacturerId: manufacturerId || undefined,
      categoryId: categoryId || undefined,
      baseUnitId: baseUnitId || undefined,
    };
    try {
      if (isEdit) {
        await updateMaterial({ id: material.materialId, data: basePayload }).unwrap();
      } else {
        await createMaterial({
          ...basePayload,
          clinicId,
          initialQuantity: initialQuantity !== '' ? Number(initialQuantity) : 0,
        }).unwrap();
      }
      onSaved?.();
      onClose?.();
    } catch (err) {
      const msg = err?.data?.message || err?.error || 'Не вдалося зберегти матеріал';
      setError(Array.isArray(msg) ? msg.join('; ') : String(msg));
    }
  };

  return (
    <Dialog
      open={open}
      onClose={isLoading ? undefined : onClose}
      maxWidth="md"
      fullWidth
      PaperProps={{
        sx: {
          borderRadius: '24px',
          bgcolor: '#F3F6F9',
          p: 0,
        },
      }}
    >
      <DialogContent sx={{ p: { xs: 3, md: 4 } }}>
        {/* HEADER */}
        <Typography sx={{ fontWeight: 800, fontSize: '1.05rem', color: '#151C22', mb: 3 }}>
          {isEdit ? 'Редагування матеріалу' : 'Додавання нового матеріалу до довідника'}
        </Typography>

        <Collapse in={!!error} sx={{ mb: error ? 2 : 0 }}>
          <Alert severity="error" onClose={() => setError('')}>{error}</Alert>
        </Collapse>

        {/* FORM GRID */}
        <Grid container spacing={2.5}>
          {/* Row 1 */}
          <Grid size={{ xs: 12, sm: 6, md: 3 }}>
            <FieldLabel>АРТИКУЛ</FieldLabel>
            <TextField
              fullWidth size="small" placeholder="ART-XXXX"
              value={article} onChange={(e) => setArticle(e.target.value)}
              sx={inputSx}
            />
          </Grid>
          <Grid size={{ xs: 12, sm: 6, md: 3 }}>
            <FieldLabel>НАЗВА МАТЕРІАЛУ</FieldLabel>
            <TextField
              fullWidth size="small" placeholder="Назва"
              value={name} onChange={(e) => setName(e.target.value)}
              sx={inputSx}
            />
          </Grid>
          <Grid size={{ xs: 12, sm: 6, md: 3 }}>
            <FieldLabel>КАТЕГОРІЯ</FieldLabel>
            <FormControl fullWidth size="small">
              <Select
                value={categoryId}
                onChange={(e) => setCategoryId(e.target.value)}
                displayEmpty
                sx={inputSx}
                renderValue={(v) => {
                  if (!v) return <Box sx={{ color: '#8A94A6' }}>Оберіть категорію</Box>;
                  return categories.find((c) => c.id === v)?.name || '';
                }}
              >
                <MenuItem value="">—</MenuItem>
                {categories.map((c) => (
                  <MenuItem key={c.id} value={c.id}>{c.name}</MenuItem>
                ))}
              </Select>
            </FormControl>
          </Grid>
          <Grid size={{ xs: 12, sm: 6, md: 3 }}>
            <FieldLabel>ВИРОБНИК</FieldLabel>
            <FormControl fullWidth size="small">
              <Select
                value={manufacturerId}
                onChange={(e) => setManufacturerId(e.target.value)}
                displayEmpty
                sx={inputSx}
                renderValue={(v) => {
                  if (!v) return <Box sx={{ color: '#8A94A6' }}>Оберіть виробника</Box>;
                  return manufacturers.find((m) => m.id === v)?.name || '';
                }}
              >
                <MenuItem value="">—</MenuItem>
                {manufacturers.map((m) => (
                  <MenuItem key={m.id} value={m.id}>{m.name}</MenuItem>
                ))}
              </Select>
            </FormControl>
          </Grid>

          {/* Row 2 */}
          <Grid size={{ xs: 12, sm: 6, md: 3 }}>
            <FieldLabel>ТИП УПАКОВКИ</FieldLabel>
            <FormControl fullWidth size="small">
              <Select
                value={packagingTypeId}
                onChange={(e) => setPackagingTypeId(e.target.value)}
                displayEmpty
                sx={inputSx}
                renderValue={(v) => {
                  if (!v) return <Box sx={{ color: '#8A94A6' }}>Оберіть тип</Box>;
                  return packagingTypes.find((p) => p.id === v)?.name || '';
                }}
              >
                <MenuItem value="">—</MenuItem>
                {packagingTypes.map((p) => (
                  <MenuItem key={p.id} value={p.id}>{p.name}</MenuItem>
                ))}
              </Select>
            </FormControl>
          </Grid>
          <Grid size={{ xs: 12, sm: 6, md: 3 }}>
            <FieldLabel>ОДИНИЦЯ ВИМІРУ</FieldLabel>
            <FormControl fullWidth size="small">
              <Select
                value={baseUnitId}
                onChange={(e) => setBaseUnitId(e.target.value)}
                displayEmpty
                sx={inputSx}
                renderValue={(v) => {
                  if (!v) return <Box sx={{ color: '#8A94A6' }}>Оберіть од.</Box>;
                  return baseUnits.find((u) => u.id === v)?.name || '';
                }}
              >
                <MenuItem value="">—</MenuItem>
                {baseUnits.map((u) => (
                  <MenuItem key={u.id} value={u.id}>{u.name}</MenuItem>
                ))}
              </Select>
            </FormControl>
          </Grid>
          <Grid size={{ xs: 12, sm: 6, md: 3 }}>
            <FieldLabel>К-СТЬ В УП.</FieldLabel>
            <TextField
              fullWidth size="small" placeholder="0"
              value={packQuantity}
              onChange={(e) => setPackQuantity(e.target.value.replace(/[^0-9]/g, ''))}
              sx={inputSx}
            />
          </Grid>
          <Grid size={{ xs: 12, sm: 6, md: 3 }}>
            <FieldLabel>КРАЇНА ВИРОБНИЦТВА</FieldLabel>
            <TextField
              fullWidth size="small"
              value={countryName}
              placeholder="—"
              disabled
              sx={{
                ...inputSx,
                '& .MuiInputBase-input.Mui-disabled': {
                  WebkitTextFillColor: '#151C22',
                  color: '#151C22',
                },
              }}
            />
          </Grid>

          {/* Description full width */}
          <Grid size={{ xs: 12 }}>
            <FieldLabel>ОПИС МАТЕРІАЛУ</FieldLabel>
            <TextField
              fullWidth multiline minRows={2} maxRows={4}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              sx={inputSx}
            />
          </Grid>
        </Grid>

        {/* DASHED DIVIDER + BOTTOM ROW */}
        <Box
          sx={{
            mt: 3,
            pt: 3,
            borderTop: '1px dashed #CBD5E1',
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            gap: 2,
            flexWrap: 'wrap',
          }}
        >
          {/* Quantity input — only in CREATE mode */}
          {!isEdit ? (
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5 }}>
              <Typography sx={fieldLabelSx}>КІЛЬКІСТЬ</Typography>
              <TextField
                size="small" placeholder="0"
                value={initialQuantity}
                onChange={(e) => setInitialQuantity(e.target.value.replace(/[^0-9.]/g, ''))}
                sx={{ ...inputSx, width: 120 }}
              />
            </Box>
          ) : (
            <Box />
          )}

          <Box sx={{ display: 'flex', gap: 1.5, alignItems: 'center' }}>
            <Button
              onClick={onClose}
              disabled={isLoading}
              sx={{
                color: '#475569',
                fontWeight: 700,
                textTransform: 'none',
                fontSize: '0.95rem',
              }}
            >
              Скасувати
            </Button>
            <Button
              onClick={handleSave}
              disabled={isLoading}
              variant="contained"
              sx={{
                bgcolor: '#3525CD',
                color: '#FFFFFF',
                borderRadius: '999px',
                px: 4,
                py: 1.25,
                textTransform: 'none',
                fontWeight: 700,
                boxShadow: '0px 8px 20px rgba(53, 37, 205, 0.25)',
                '&:hover': { bgcolor: '#2A1DB3' },
              }}
              startIcon={isLoading ? <CircularProgress size={16} sx={{ color: '#FFFFFF' }} /> : null}
            >
              {isLoading ? 'Збереження...' : 'Зберегти'}
            </Button>
          </Box>
        </Box>
      </DialogContent>
    </Dialog>
  );
};

export default MaterialModal;
