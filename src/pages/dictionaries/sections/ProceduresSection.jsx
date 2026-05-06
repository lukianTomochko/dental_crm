import React, { useState } from 'react';
import {
  Accordion,
  AccordionDetails,
  AccordionSummary,
  Alert,
  Box,
  Button,
  Chip,
  CircularProgress,
  IconButton,
  Snackbar,
  Stack,
  Tooltip,
  Typography,
} from '@mui/material';
import ExpandMoreOutlinedIcon from '@mui/icons-material/ExpandMoreOutlined';
import EditOutlinedIcon from '@mui/icons-material/EditOutlined';
import DeleteOutlineOutlinedIcon from '@mui/icons-material/DeleteOutlineOutlined';
import AddRoundedIcon from '@mui/icons-material/AddRounded';
import AccessTimeOutlinedIcon from '@mui/icons-material/AccessTimeOutlined';
import LocalAtmOutlinedIcon from '@mui/icons-material/LocalAtmOutlined';
import MedicalServicesOutlinedIcon from '@mui/icons-material/MedicalServicesOutlined';
import FileDownloadOutlinedIcon from '@mui/icons-material/FileDownloadOutlined';
import FileUploadOutlinedIcon from '@mui/icons-material/FileUploadOutlined';

import {
  useGetProceduresGroupedQuery,
  useDeleteProcedureMutation,
  useLazyExportDictionaryCsvQuery,
} from '../../../features/api/apiSlice';
import ProcedureModal from '../ProcedureModal';
import ImportCsvModal from '../ImportCsvModal';
import { downloadCsv } from '../csvDownload';

const PRIMARY = '#3525CD';
const TEXT_PRIMARY = '#151C22';
const TEXT_MUTED = '#64748B';
const ACTION_RED = '#DC2626';
const BORDER = '#E5E7EB';

/**
 * Procedures dictionary — Accordion-by-Category view.
 *
 * Data shape (from `/dictionaries/procedures-grouped`):
 *   { groups: [{ categoryId, categoryName, count, items: [...] }] }
 *
 * Each `items[*]` carries `durationMinutes` (integer) and `price`
 * (number) already converted by the backend, so this component only
 * formats them for display.
 */
const ProceduresSection = ({ config }) => {
  const { title, subtitle } = config;
  const { data, isFetching, error } = useGetProceduresGroupedQuery();
  const [deleteProcedure] = useDeleteProcedureMutation();

  const [modalState, setModalState] = useState({ open: false, mode: 'create', initial: null });
  const [errorMsg, setErrorMsg] = useState('');
  const [busyId, setBusyId] = useState(null);
  const [importOpen, setImportOpen] = useState(false);
  const [toast, setToast] = useState({ open: false, severity: 'success', message: '' });
  const [triggerExport, { isFetching: isExporting }] =
    useLazyExportDictionaryCsvQuery();

  // CSV upsert summary toast — same shape as the inline-dict path so
  // the user sees a consistent message across all dictionaries.
  const handleImported = (result) => {
    if (!result) return;
    const c = result.created || 0;
    const u = result.updated || 0;
    const f = result.failed || 0;
    setToast({
      open: true,
      severity: f > 0 ? 'warning' : 'success',
      message: `Створено: ${c}, Оновлено: ${u}, З помилками: ${f}`,
    });
  };

  const handleExport = async () => {
    try {
      const csv = await triggerExport('procedures').unwrap();
      downloadCsv(csv, 'procedures.csv');
    } catch {
      console.warn('Failed to export procedures.csv');
    }
  };

  const openCreate = () => setModalState({ open: true, mode: 'create', initial: null });
  const openEdit = (proc) =>
    setModalState({ open: true, mode: 'edit', initial: proc });
  const closeModal = () => setModalState((s) => ({ ...s, open: false }));

  const handleDelete = async (proc) => {
    setErrorMsg('');
    setBusyId(proc.id);
    try {
      await deleteProcedure(proc.id).unwrap();
    } catch (err) {
      const msg =
        err?.data?.message ||
        err?.error ||
        'Не вдалося видалити процедуру.';
      setErrorMsg(Array.isArray(msg) ? msg.join('; ') : String(msg));
    } finally {
      setBusyId(null);
    }
  };

  const groups = data?.groups || [];

  return (
    <Stack spacing={3}>
      {/* Header + primary action button */}
      <Stack direction="row" alignItems="flex-start" justifyContent="space-between" spacing={2}>
        <Box>
          <Typography sx={{ fontSize: 22, fontWeight: 800, color: TEXT_PRIMARY }}>
            {title}
          </Typography>
          {subtitle && (
            <Typography sx={{ fontSize: 14, color: TEXT_MUTED, mt: 0.5 }}>
              {subtitle}
            </Typography>
          )}
        </Box>
        <Stack direction="row" spacing={1.25} sx={{ flexShrink: 0 }}>
          <Button
            startIcon={<FileDownloadOutlinedIcon />}
            onClick={handleExport}
            disabled={isExporting || !groups.some((g) => g.items.length > 0)}
            variant="outlined"
            sx={{
              borderColor: '#D1D5DB',
              color: TEXT_PRIMARY,
              textTransform: 'none',
              fontWeight: 600,
              borderRadius: '999px',
              px: 2.5,
              '&:hover': { borderColor: PRIMARY, bgcolor: '#F5F3FF' },
            }}
          >
            Експорт CSV
          </Button>
          <Button
            startIcon={<FileUploadOutlinedIcon />}
            onClick={() => setImportOpen(true)}
            variant="outlined"
            sx={{
              borderColor: '#D1D5DB',
              color: TEXT_PRIMARY,
              textTransform: 'none',
              fontWeight: 600,
              borderRadius: '999px',
              px: 2.5,
              '&:hover': { borderColor: PRIMARY, bgcolor: '#F5F3FF' },
            }}
          >
            Імпорт CSV
          </Button>
          <Button
            startIcon={<AddRoundedIcon />}
            onClick={openCreate}
            sx={{
              bgcolor: PRIMARY,
              color: '#fff',
              borderRadius: '999px',
              textTransform: 'none',
              fontWeight: 700,
              px: 3,
              py: 1.2,
              whiteSpace: 'nowrap',
              '&:hover': { bgcolor: '#2C1FB0' },
            }}
          >
            Додати процедуру
          </Button>
        </Stack>
      </Stack>

      {errorMsg && (
        <Alert severity="error" onClose={() => setErrorMsg('')} sx={{ borderRadius: 2 }}>
          {errorMsg}
        </Alert>
      )}
      {error && (
        <Alert severity="error" sx={{ borderRadius: 2 }}>
          Не вдалося завантажити процедури.
        </Alert>
      )}

      {/* Column header strip — mirrors the table look from inline dicts */}
      <Box
        sx={{
          display: 'grid',
          gridTemplateColumns: '1fr 140px 140px 100px',
          alignItems: 'center',
          px: 3,
          py: 1.5,
          fontSize: 11,
          fontWeight: 700,
          color: TEXT_MUTED,
          textTransform: 'uppercase',
          letterSpacing: '0.08em',
        }}
      >
        <Box>Назва та опис</Box>
        <Box sx={{ textAlign: 'center' }}>Тривалість</Box>
        <Box sx={{ textAlign: 'right' }}>Ціна</Box>
        <Box sx={{ textAlign: 'right' }}>Дії</Box>
      </Box>

      {isFetching && !data ? (
        <Box sx={{ display: 'flex', justifyContent: 'center', p: 6 }}>
          <CircularProgress />
        </Box>
      ) : groups.length === 0 ? (
        <Alert severity="info" sx={{ borderRadius: 2 }}>
          Категорій процедур ще немає. Спочатку створіть категорію у
          довіднику «Категорії процедур».
        </Alert>
      ) : (
        <Stack spacing={1.5}>
          {groups.map((group) => (
            <Accordion
              key={group.categoryId}
              disableGutters
              elevation={0}
              sx={{
                bgcolor: '#fff',
                border: `1px solid ${BORDER}`,
                borderRadius: '12px !important',
                overflow: 'hidden',
                '&:before': { display: 'none' },
              }}
            >
              <AccordionSummary
                expandIcon={<ExpandMoreOutlinedIcon />}
                sx={{
                  px: 3,
                  py: 1,
                  '& .MuiAccordionSummary-content': {
                    alignItems: 'center',
                    gap: 1.5,
                  },
                }}
              >
                <Box
                  sx={{
                    width: 36,
                    height: 36,
                    borderRadius: 2,
                    bgcolor: '#EAE6FE',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    color: PRIMARY,
                  }}
                >
                  <MedicalServicesOutlinedIcon fontSize="small" />
                </Box>
                <Stack spacing={0.25} sx={{ flex: 1 }}>
                  <Typography sx={{ fontWeight: 700, color: TEXT_PRIMARY }}>
                    {group.categoryName || '—'}
                  </Typography>
                  <Typography sx={{ fontSize: 12, color: TEXT_MUTED }}>
                    {group.count} {pluralPositions(group.count)}
                  </Typography>
                </Stack>
              </AccordionSummary>

              <AccordionDetails sx={{ p: 0, borderTop: `1px solid ${BORDER}` }}>
                {group.items.length === 0 ? (
                  <Typography sx={{ color: TEXT_MUTED, p: 3, fontSize: 14 }}>
                    У цій категорії немає процедур.
                  </Typography>
                ) : (
                  <Stack divider={<Box sx={{ borderTop: `1px solid ${BORDER}` }} />}>
                    {group.items.map((proc) => (
                      <Box
                        key={proc.id}
                        sx={{
                          display: 'grid',
                          gridTemplateColumns: '1fr 140px 140px 100px',
                          alignItems: 'center',
                          px: 3,
                          py: 2,
                        }}
                      >
                        {/* Name + description */}
                        <Box sx={{ pr: 2, minWidth: 0 }}>
                          <Typography sx={{ fontWeight: 700, color: TEXT_PRIMARY }}>
                            {proc.name}
                          </Typography>
                          {proc.description && (
                            <Typography
                              sx={{
                                fontSize: 13,
                                color: TEXT_MUTED,
                                mt: 0.25,
                                overflow: 'hidden',
                                textOverflow: 'ellipsis',
                                whiteSpace: 'nowrap',
                              }}
                            >
                              {proc.description}
                            </Typography>
                          )}
                        </Box>

                        {/* Duration */}
                        <Stack
                          direction="row"
                          spacing={0.75}
                          alignItems="center"
                          justifyContent="center"
                          sx={{ color: TEXT_MUTED, fontSize: 14 }}
                        >
                          <AccessTimeOutlinedIcon fontSize="small" />
                          <span>
                            {proc.durationMinutes != null
                              ? `${proc.durationMinutes} хв`
                              : '—'}
                          </span>
                        </Stack>

                        {/* Price */}
                        <Box sx={{ textAlign: 'right' }}>
                          <Chip
                            label={
                              proc.price != null
                                ? `${formatPrice(proc.price)} грн`
                                : '—'
                            }
                            sx={{
                              bgcolor: '#F0FDF4',
                              color: '#15803D',
                              fontWeight: 700,
                              '& .MuiChip-icon': { color: '#15803D' },
                            }}
                          />
                        </Box>

                        {/* Actions */}
                        <Stack direction="row" spacing={0.5} justifyContent="flex-end">
                          <Tooltip title="Редагувати">
                            <IconButton
                              size="small"
                              onClick={() => openEdit(proc)}
                              sx={{ color: PRIMARY }}
                            >
                              <EditOutlinedIcon fontSize="small" />
                            </IconButton>
                          </Tooltip>
                          <Tooltip title="Видалити">
                            <span>
                              <IconButton
                                size="small"
                                onClick={() => handleDelete(proc)}
                                disabled={busyId === proc.id}
                                sx={{ color: ACTION_RED }}
                              >
                                {busyId === proc.id ? (
                                  <CircularProgress size={14} />
                                ) : (
                                  <DeleteOutlineOutlinedIcon fontSize="small" />
                                )}
                              </IconButton>
                            </span>
                          </Tooltip>
                        </Stack>
                      </Box>
                    ))}
                  </Stack>
                )}
              </AccordionDetails>
            </Accordion>
          ))}
        </Stack>
      )}

      <ProcedureModal
        open={modalState.open}
        mode={modalState.mode}
        initial={modalState.initial}
        onClose={closeModal}
      />

      <ImportCsvModal
        open={importOpen}
        entity="procedures"
        entityTitle="Процедури"
        onClose={() => setImportOpen(false)}
        onImported={handleImported}
      />

      <Snackbar
        open={toast.open}
        autoHideDuration={5000}
        onClose={() => setToast((t) => ({ ...t, open: false }))}
        anchorOrigin={{ vertical: 'bottom', horizontal: 'center' }}
      >
        <Alert
          severity={toast.severity}
          variant="filled"
          onClose={() => setToast((t) => ({ ...t, open: false }))}
          sx={{ borderRadius: 2, minWidth: 320 }}
        >
          {toast.message}
        </Alert>
      </Snackbar>
    </Stack>
  );
};

// ---- helpers ----
const formatPrice = (n) => {
  // 4500 → "4 500"; 4500.5 → "4 500.5". Decimal(6,1) so at most one dp.
  const s = Number(n).toString();
  const [intPart, dec] = s.split('.');
  const grouped = intPart.replace(/\B(?=(\d{3})+(?!\d))/g, ' ');
  return dec ? `${grouped}.${dec}` : grouped;
};

const pluralPositions = (n) => {
  // 1 позиція, 2-4 позиції, 5+ позицій (Ukrainian plural)
  const mod10 = n % 10;
  const mod100 = n % 100;
  if (mod10 === 1 && mod100 !== 11) return 'позиція';
  if (mod10 >= 2 && mod10 <= 4 && (mod100 < 10 || mod100 >= 20)) return 'позиції';
  return 'позицій';
};

export default ProceduresSection;
