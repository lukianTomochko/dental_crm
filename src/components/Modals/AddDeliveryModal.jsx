import React, { useState, useMemo, useEffect } from 'react';
import {
  Dialog, DialogContent, Box, Typography, Button, IconButton, TextField,
  Table, TableBody, TableCell, TableContainer, TableHead, TableRow,
  Autocomplete, Alert, CircularProgress, Paper,
} from '@mui/material';
import CloseIcon from '@mui/icons-material/Close';
import AddIcon from '@mui/icons-material/Add';
import DeleteOutlinedIcon from '@mui/icons-material/DeleteOutlined';
import { LocalizationProvider } from '@mui/x-date-pickers/LocalizationProvider';
import { AdapterDateFns } from '@mui/x-date-pickers/AdapterDateFns';
import { DateTimePicker } from '@mui/x-date-pickers/DateTimePicker';
import { uk } from 'date-fns/locale';
import { format as formatDateFns } from 'date-fns';

import {
  useCreateSupplyDeliveryMutation,
  useUpdateSupplyDeliveryMutation,
} from '../../features/api/apiSlice';

// =====================
//   HELPERS
// =====================
const formatCurrency = (val) => {
  const num = Number(val || 0);
  return `${num.toLocaleString('uk-UA', { minimumFractionDigits: 0, maximumFractionDigits: 0 })} грн`;
};

const formatDateTimeShort = (val) => {
  if (!val) return '';
  const d = new Date(val);
  if (isNaN(d.getTime())) return '';
  return formatDateFns(d, 'dd.MM.yyyy HH:mm', { locale: uk });
};

// =====================
//   STYLES
// =====================
const inputSx = {
  bgcolor: '#FFFFFF',
  borderRadius: '12px',
  '& .MuiOutlinedInput-root': { borderRadius: '12px', bgcolor: '#FFFFFF' },
  '& .MuiOutlinedInput-notchedOutline': { borderColor: '#E2E8F0' },
  '&:hover .MuiOutlinedInput-notchedOutline': { borderColor: '#CBD5E1' },
  '& .Mui-focused .MuiOutlinedInput-notchedOutline': { borderColor: '#3525CD' },
};

const tinyLabelSx = {
  color: '#8A94A6',
  fontSize: '0.65rem',
  fontWeight: 800,
  textTransform: 'uppercase',
  letterSpacing: '0.04em',
  mb: 0.5,
};

const headCellSx = {
  color: '#8A94A6',
  fontSize: '0.7rem',
  fontWeight: 800,
  textTransform: 'uppercase',
  letterSpacing: '0.04em',
  borderBottom: 'none',
  py: 1.25,
};

const bodyCellSx = {
  color: '#151C22',
  fontSize: '0.9rem',
  borderBottom: '1px solid #F1F5F9',
  py: 1.25,
};

// =====================
//   COMPONENT
// =====================
const emptyRow = () => ({
  // Local row id for React keys
  rowId: `r_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
  materialId: null,    // resolved when material is picked
  receivedQty: '',
});

const AddDeliveryModal = ({ isOpen, onClose, requestDetails, initialDeliveryData = null }) => {
  const isEditMode = Boolean(initialDeliveryData?.id);

  const [deliveryDate, setDeliveryDate] = useState(new Date());
  const [rows, setRows] = useState([emptyRow()]);
  const [errorMsg, setErrorMsg] = useState('');

  const [createDelivery, { isLoading: creating }] = useCreateSupplyDeliveryMutation();
  const [updateDelivery, { isLoading: updating }] = useUpdateSupplyDeliveryMutation();
  const saving = creating || updating;

  // ---- Reset state every time the modal opens ----
  useEffect(() => {
    if (!isOpen) return;
    setErrorMsg('');
    if (isEditMode) {
      const dt = initialDeliveryData?.dateTime ? new Date(initialDeliveryData.dateTime) : new Date();
      setDeliveryDate(isNaN(dt.getTime()) ? new Date() : dt);
      const prefill = (initialDeliveryData?.items || [])
        .filter((it) => it.materialId != null)
        .map((it) => ({
          rowId: `r_${it.id || it.materialId}_${Math.random().toString(36).slice(2, 7)}`,
          materialId: it.materialId,
          receivedQty: String(it.quantity ?? ''),
        }));
      setRows(prefill.length > 0 ? prefill : [emptyRow()]);
    } else {
      setDeliveryDate(new Date());
      setRows([emptyRow()]);
    }
    // Only re-run when opened or when target delivery changes
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen, initialDeliveryData?.id]);

  // ---- Source items (from the parent request) ----
  const requestNumber = requestDetails?.request?.number || '';
  const supplierName = requestDetails?.request?.supplierName || '';
  const createdAt = requestDetails?.request?.createdAt || null;
  const sourceItems = requestDetails?.requestItems || [];

  // Build a map: materialId -> source item, plus a list of selectable materials
  // Only include items that still have remaining balance > 0.
  const sourceByMaterialId = useMemo(() => {
    const map = new Map();
    for (const it of sourceItems) {
      if (it.materialId != null) map.set(it.materialId, it);
    }
    return map;
  }, [sourceItems]);

  // In edit mode the parent request's `remainingBalance` already excludes
  // this delivery's quantities (since deliveries are aggregated server-side),
  // so the cap for a row is `remaining + currentQtyInThisDelivery`.
  const initialQtyByMaterialId = useMemo(() => {
    const m = new Map();
    if (isEditMode) {
      for (const it of initialDeliveryData?.items || []) {
        if (it.materialId != null) m.set(it.materialId, Number(it.quantity || 0));
      }
    }
    return m;
  }, [isEditMode, initialDeliveryData]);

  const getCapForMaterial = (materialId) => {
    const src = sourceByMaterialId.get(materialId);
    if (!src) return 0;
    const baseRemaining = Number(src.remainingBalance || 0);
    return baseRemaining + (initialQtyByMaterialId.get(materialId) || 0);
  };

  const availableMaterials = useMemo(() => {
    const usedIds = new Set(rows.map((r) => r.materialId).filter(Boolean));
    return sourceItems
      .filter((it) => getCapForMaterial(it.materialId) > 0)
      .filter((it) => !usedIds.has(it.materialId));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sourceItems, rows, initialQtyByMaterialId]);

  // ---- Row mutators ----
  const updateRow = (rowId, patch) => {
    setRows((rs) => rs.map((r) => (r.rowId === rowId ? { ...r, ...patch } : r)));
  };
  const addRow = () => setRows((rs) => [...rs, emptyRow()]);
  const removeRow = (rowId) => {
    setRows((rs) => {
      const next = rs.filter((r) => r.rowId !== rowId);
      return next.length === 0 ? [emptyRow()] : next;
    });
  };

  // ---- Derived totals ----
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const totalSum = useMemo(() => {
    return rows.reduce((sum, r) => {
      const src = r.materialId != null ? sourceByMaterialId.get(r.materialId) : null;
      if (!src) return sum;
      const qty = Number(r.receivedQty || 0);
      const price = Number(src.pricePerPack || 0);
      return sum + qty * price;
    }, 0);
  }, [rows, sourceByMaterialId]);

  // ---- Submit ----
  const handleSubmit = async () => {
    setErrorMsg('');

    if (!requestDetails?.request?.id) {
      setErrorMsg('Немає прив’язаної заявки');
      return;
    }
    if (!(deliveryDate instanceof Date) || isNaN(deliveryDate.getTime())) {
      setErrorMsg('Невірна дата поставки');
      return;
    }

    const filled = rows.filter((r) => r.materialId != null);
    if (filled.length === 0) {
      setErrorMsg('Додайте хоча б один матеріал у поставку');
      return;
    }
    for (const [idx, r] of filled.entries()) {
      const src = sourceByMaterialId.get(r.materialId);
      if (!src) {
        setErrorMsg(`Позиція №${idx + 1}: матеріал не належить до заявки`);
        return;
      }
      const qty = Number(r.receivedQty);
      if (!qty || qty <= 0) {
        setErrorMsg(`Позиція №${idx + 1}: кількість має бути > 0`);
        return;
      }
      const cap = getCapForMaterial(r.materialId);
      if (qty > cap) {
        setErrorMsg(
          `Позиція №${idx + 1}: отримано (${qty}) перевищує доступний залишок (${cap})`,
        );
        return;
      }
    }

    const items = filled.map((r) => {
      const src = sourceByMaterialId.get(r.materialId);
      return {
        materialId: r.materialId,
        receivedQuantity: Number(r.receivedQty),
        price: Number(src?.pricePerPack || 0),
      };
    });

    try {
      if (isEditMode) {
        await updateDelivery({
          id: initialDeliveryData.id,
          supplyRequestId: requestDetails.request.id,
          data: {
            deliveryDateTime: deliveryDate.toISOString(),
            items,
          },
        }).unwrap();
      } else {
        await createDelivery({
          supplyRequestId: requestDetails.request.id,
          deliveryDateTime: deliveryDate.toISOString(),
          items,
        }).unwrap();
      }
      onClose?.();
    } catch (err) {
      const msg = err?.data?.message || 'Не вдалося зберегти поставку';
      setErrorMsg(Array.isArray(msg) ? msg.join('; ') : String(msg));
    }
  };

  return (
    <Dialog
      open={Boolean(isOpen)}
      onClose={() => { if (!saving) onClose?.(); }}
      maxWidth="md"
      fullWidth
      PaperProps={{
        sx: {
          borderRadius: '24px',
          bgcolor: '#F8FAFC',
          overflow: 'hidden',
        },
      }}
    >
      <LocalizationProvider dateAdapter={AdapterDateFns} adapterLocale={uk}>
        <DialogContent sx={{ p: 3 }}>
          {/* HEADER */}
          <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', mb: 2.5 }}>
            <Typography sx={{ fontWeight: 800, fontSize: '1.25rem', color: '#151C22' }}>
              {isEditMode ? 'Редагування поставки' : 'Внесення поставки'}
            </Typography>
            <IconButton size="small" onClick={() => { if (!saving) onClose?.(); }} sx={{ color: '#8A94A6' }}>
              <CloseIcon />
            </IconButton>
          </Box>

          {/* INFO ROW */}
          <Box
            sx={{
              display: 'flex',
              flexWrap: 'wrap',
              gap: 2,
              alignItems: 'flex-end',
              mb: 2.5,
            }}
          >
            <Box sx={{ flex: '1 1 280px', minWidth: 240 }}>
              <Typography sx={tinyLabelSx}>До заявки</Typography>
              <Typography
                sx={{
                  fontSize: '0.95rem',
                  fontWeight: 700,
                  color: '#151C22',
                  bgcolor: '#FFFFFF',
                  border: '1px solid #EEF1F6',
                  borderRadius: '12px',
                  px: 1.5,
                  py: 1.1,
                }}
              >
                {requestNumber || '—'}
                {supplierName ? ` (${supplierName})` : ''}
                {createdAt ? ` | ${formatDateTimeShort(createdAt)}` : ''}
              </Typography>
            </Box>
            <Box sx={{ flex: '0 1 240px', minWidth: 220 }}>
              <Typography sx={tinyLabelSx}>Дата та час поставки</Typography>
              <DateTimePicker
                value={deliveryDate}
                onChange={(v) => setDeliveryDate(v)}
                format="dd.MM.yyyy HH:mm"
                ampm={false}
                slotProps={{
                  textField: { size: 'small', sx: { ...inputSx, width: '100%' } },
                }}
              />
            </Box>
          </Box>

          {/* ITEMS TABLE */}
          <Paper
            elevation={0}
            sx={{
              borderRadius: '20px',
              border: '1px solid #EEF1F6',
              overflow: 'hidden',
              bgcolor: '#FFFFFF',
              mb: 2,
            }}
          >
            <TableContainer>
              <Table size="small">
                <TableHead>
                  <TableRow sx={{ bgcolor: '#F8FAFC' }}>
                    <TableCell sx={{ ...headCellSx, pl: 2.5 }}>Матеріал (із заявки)</TableCell>
                    <TableCell sx={headCellSx} align="right">Очікувалося</TableCell>
                    <TableCell sx={headCellSx} align="right">Отримано</TableCell>
                    <TableCell sx={headCellSx} align="right">Ціна</TableCell>
                    <TableCell sx={headCellSx} align="right">Сума</TableCell>
                    <TableCell sx={{ ...headCellSx, width: 56 }} align="center"></TableCell>
                  </TableRow>
                </TableHead>
                <TableBody>
                  {rows.map((row) => {
                    const src = row.materialId != null ? sourceByMaterialId.get(row.materialId) : null;
                    const isEmpty = !src;
                    const qty = Number(row.receivedQty || 0);
                    const price = Number(src?.pricePerPack || 0);
                    const sum = qty * price;
                    const cap = !isEmpty ? getCapForMaterial(row.materialId) : 0;
                    const overLimit = !isEmpty && qty > cap;

                    // Options for the autocomplete: visible items + the currently
                    // selected one (so it stays selectable when re-opening).
                    const options = [
                      ...availableMaterials,
                      ...(src ? [src] : []),
                    ].filter(
                      (v, i, arr) => arr.findIndex((x) => x.materialId === v.materialId) === i,
                    );

                    return (
                      <TableRow key={row.rowId} hover>
                        {/* Material picker */}
                        <TableCell sx={{ ...bodyCellSx, pl: 2.5 }}>
                          {isEmpty ? (
                            <Autocomplete
                              size="small"
                              options={options}
                              value={null}
                              getOptionLabel={(o) => o?.name || ''}
                              isOptionEqualToValue={(o, v) => o?.materialId === v?.materialId}
                              onChange={(_, val) => {
                                if (!val) return;
                                updateRow(row.rowId, { materialId: val.materialId });
                              }}
                              renderOption={(props, option) => (
                                <li {...props} key={option.materialId}>
                                  <Box sx={{ display: 'flex', flexDirection: 'column' }}>
                                    <Typography sx={{ fontWeight: 700, fontSize: '0.85rem' }}>
                                      {option.name}
                                    </Typography>
                                    <Typography sx={{ color: '#8A94A6', fontSize: '0.72rem' }}>
                                      {option.article ? `АРТ: ${option.article} • ` : ''}
                                      Залишок: {option.remainingBalance} {option.unit || ''}
                                    </Typography>
                                  </Box>
                                </li>
                              )}
                              renderInput={(params) => (
                                <TextField
                                  {...params}
                                  placeholder="Оберіть матеріал..."
                                  sx={{
                                    ...inputSx,
                                    '& .MuiOutlinedInput-root': {
                                      borderRadius: '999px',
                                      bgcolor: '#FFFFFF',
                                    },
                                    '& .MuiOutlinedInput-notchedOutline': {
                                      borderColor: '#3525CD',
                                      borderWidth: '1.5px',
                                    },
                                    '&:hover .MuiOutlinedInput-notchedOutline': {
                                      borderColor: '#3525CD',
                                    },
                                    '& .Mui-focused .MuiOutlinedInput-notchedOutline': {
                                      borderColor: '#3525CD',
                                    },
                                  }}
                                />
                              )}
                            />
                          ) : (
                            <Box>
                              <Typography sx={{ fontWeight: 700, color: '#151C22', fontSize: '0.9rem' }}>
                                {src.name}
                              </Typography>
                              {src.article && (
                                <Typography sx={{ color: '#8A94A6', fontSize: '0.72rem' }}>
                                  АРТ: {src.article}
                                </Typography>
                              )}
                            </Box>
                          )}
                        </TableCell>

                        {/* Expected */}
                        <TableCell sx={bodyCellSx} align="right">
                          {isEmpty ? '—' : `${cap} ${src.unit || ''}`.trim()}
                        </TableCell>

                        {/* Received */}
                        <TableCell sx={bodyCellSx} align="right">
                          {isEmpty ? (
                            '—'
                          ) : (
                            <TextField
                              type="number"
                              size="small"
                              value={row.receivedQty}
                              onChange={(e) => {
                                const v = e.target.value;
                                if (v === '' || /^\d*\.?\d*$/.test(v)) {
                                  updateRow(row.rowId, { receivedQty: v });
                                }
                              }}
                              inputProps={{ min: 0, max: cap, step: 'any', style: { textAlign: 'right' } }}
                              sx={{ ...inputSx, width: 80 }}
                              error={overLimit}
                            />
                          )}
                        </TableCell>

                        {/* Price */}
                        <TableCell sx={bodyCellSx} align="right">
                          {isEmpty ? '—' : formatCurrency(price)}
                        </TableCell>

                        {/* Sum */}
                        <TableCell sx={{ ...bodyCellSx, fontWeight: 700 }} align="right">
                          {isEmpty ? '—' : formatCurrency(sum)}
                        </TableCell>

                        {/* Remove */}
                        <TableCell sx={bodyCellSx} align="center">
                          <IconButton
                            size="small"
                            onClick={() => removeRow(row.rowId)}
                            sx={{ color: '#8A94A6' }}
                          >
                            <DeleteOutlinedIcon fontSize="small" />
                          </IconButton>
                        </TableCell>
                      </TableRow>
                    );
                  })}
                </TableBody>
              </Table>
            </TableContainer>

            <Box sx={{ px: 2, py: 1.5, borderTop: '1px solid #F1F5F9' }}>
              <Button
                size="small"
                startIcon={<AddIcon />}
                onClick={addRow}
                disabled={availableMaterials.length === 0}
                sx={{
                  color: '#3525CD',
                  textTransform: 'none',
                  fontWeight: 700,
                  '&:hover': { bgcolor: '#EEF2FF' },
                }}
              >
                Додати позицію
              </Button>
            </Box>
          </Paper>

          {errorMsg && (
            <Alert severity="error" sx={{ mb: 2, borderRadius: '12px' }}>
              {errorMsg}
            </Alert>
          )}

          {/* FOOTER */}
          <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mt: 2 }}>
            <Box>
              <Typography component="span" sx={{ color: '#8A94A6', fontWeight: 700, mr: 1 }}>
                Разом:
              </Typography>
              <Typography component="span" sx={{ color: '#3525CD', fontWeight: 800, fontSize: '1.1rem' }}>
                {formatCurrency(totalSum)}
              </Typography>
            </Box>
            <Box sx={{ display: 'flex', gap: 1.5 }}>
              <Button
                onClick={() => { if (!saving) onClose?.(); }}
                disabled={saving}
                sx={{
                  color: '#475569',
                  textTransform: 'none',
                  fontWeight: 700,
                  borderRadius: '999px',
                  px: 3,
                }}
              >
                Скасувати
              </Button>
              <Button
                variant="contained"
                onClick={handleSubmit}
                disabled={saving}
                startIcon={saving ? <CircularProgress size={16} sx={{ color: '#FFF' }} /> : null}
                sx={{
                  bgcolor: '#3525CD',
                  color: '#FFFFFF',
                  borderRadius: '999px',
                  textTransform: 'none',
                  fontWeight: 700,
                  px: 3,
                  boxShadow: '0px 8px 20px rgba(53, 37, 205, 0.25)',
                  '&:hover': { bgcolor: '#2A1DB3' },
                }}
              >
                {saving
                  ? 'Збереження...'
                  : isEditMode
                  ? 'Зберегти зміни'
                  : 'Зберегти поставку'}
              </Button>
            </Box>
          </Box>
        </DialogContent>
      </LocalizationProvider>
    </Dialog>
  );
};

export default AddDeliveryModal;
