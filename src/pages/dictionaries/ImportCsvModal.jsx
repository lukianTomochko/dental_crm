import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Alert,
  Box,
  Button,
  CircularProgress,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  IconButton,
  List,
  ListItem,
  ListItemText,
  Stack,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Typography,
} from '@mui/material';
import CloseIcon from '@mui/icons-material/Close';
import UploadFileOutlinedIcon from '@mui/icons-material/UploadFileOutlined';
import CheckCircleOutlinedIcon from '@mui/icons-material/CheckCircleOutlined';
import ErrorOutlinedIcon from '@mui/icons-material/ErrorOutlined';

import { useImportDictionaryMutation } from '../../features/api/apiSlice';

const PRIMARY = '#3525CD';
const TEXT_PRIMARY = '#151C22';
const TEXT_MUTED = '#64748B';
const ROW_BORDER = '#E5E7EB';
const SUCCESS = '#16A34A';
const DANGER = '#DC2626';

/**
 * Two-step CSV import:
 *   1. User picks a file → we parse it client-side (no PapaParse
 *      dependency: the format is plain enough that a hand-rolled
 *      RFC-4180 reader handles it). Preview the first ~50 rows.
 *   2. User clicks "Імпортувати" → we POST `{ rows: [...] }` to
 *      `/dictionaries/:entity/import`. The server returns a per-row
 *      error summary which we render inline.
 *
 * Headers may be either the FE label ("Назва", "Країна") or the API
 * key ("name", "countryId") — the backend normalises both.
 */
const ImportCsvModal = ({ open, entity, entityTitle, onClose, onImported }) => {
  const fileRef = useRef(null);
  const [parsedRows, setParsedRows] = useState([]);   // [{ ...row }, ...]
  const [parseError, setParseError] = useState('');
  const [parsedFilename, setParsedFilename] = useState('');
  const [serverResult, setServerResult] = useState(null); // { created, failed, errors } | null

  const [importMutation, { isLoading }] = useImportDictionaryMutation();

  // Reset state on every open so re-opening doesn't show stale data.
  useEffect(() => {
    if (open) {
      setParsedRows([]);
      setParseError('');
      setParsedFilename('');
      setServerResult(null);
    }
  }, [open]);

  const headers = useMemo(
    () => (parsedRows.length ? Object.keys(parsedRows[0]) : []),
    [parsedRows],
  );
  const previewRows = useMemo(() => parsedRows.slice(0, 50), [parsedRows]);

  const handlePickFile = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setParsedFilename(file.name);
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const text = String(reader.result || '');
        const rows = parseCsv(text);
        if (rows.length === 0) {
          setParseError('Файл порожній або не містить рядків даних.');
          setParsedRows([]);
          return;
        }
        setParseError('');
        setParsedRows(rows);
      } catch (err) {
        setParseError(`Не вдалося розпарсити CSV: ${err?.message || err}`);
        setParsedRows([]);
      }
    };
    reader.onerror = () => setParseError('Не вдалося прочитати файл.');
    reader.readAsText(file, 'utf-8');
    // Allow re-picking the same file twice in a row.
    e.target.value = '';
  };

  const handleImport = async () => {
    setServerResult(null);
    try {
      const result = await importMutation({
        entity,
        rows: parsedRows,
      }).unwrap();
      setServerResult(result);
      // Always notify the parent with the full summary — it decides
      // toast severity based on `failed > 0`. Previous version only
      // notified on a perfect import which suppressed useful partial
      // success messages ("5 створено, 3 оновлено, 1 з помилкою").
      onImported?.(result);
    } catch (err) {
      const msg =
        err?.data?.message || err?.error || 'Не вдалося виконати імпорт.';
      setParseError(Array.isArray(msg) ? msg.join('; ') : String(msg));
    }
  };

  return (
    <Dialog
      open={open}
      onClose={isLoading ? undefined : onClose}
      maxWidth="md"
      fullWidth
      PaperProps={{ sx: { borderRadius: 3 } }}
    >
      <DialogTitle
        sx={{
          fontWeight: 800,
          color: TEXT_PRIMARY,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
        }}
      >
        <span>Імпорт CSV: {entityTitle}</span>
        <IconButton onClick={onClose} disabled={isLoading} size="small">
          <CloseIcon />
        </IconButton>
      </DialogTitle>

      <DialogContent dividers sx={{ pt: 3 }}>
        <Stack spacing={2.5}>
          <Typography sx={{ color: TEXT_MUTED, fontSize: 14 }}>
            Кожен рядок створюється як новий запис. Заголовки можуть бути
            українськими (як у експорті) або англійськими ключами полів.
            Для довідників із посиланням можна вказати або
            числовий ID, або назву — система знайде відповідний запис
            автоматично.
          </Typography>

          <Box>
            <input
              ref={fileRef}
              type="file"
              accept=".csv,text/csv"
              onChange={handlePickFile}
              style={{ display: 'none' }}
            />
            <Button
              startIcon={<UploadFileOutlinedIcon />}
              onClick={() => fileRef.current?.click()}
              disabled={isLoading}
              variant="outlined"
              sx={{
                borderColor: PRIMARY,
                color: PRIMARY,
                textTransform: 'none',
                fontWeight: 700,
                borderRadius: '999px',
                px: 3,
              }}
            >
              {parsedFilename ? 'Обрати інший файл' : 'Обрати CSV-файл'}
            </Button>
            {parsedFilename && (
              <Typography sx={{ ml: 2, display: 'inline', color: TEXT_MUTED, fontSize: 13 }}>
                {parsedFilename} · знайдено {parsedRows.length} рядків
              </Typography>
            )}
          </Box>

          {parseError && (
            <Alert severity="error" onClose={() => setParseError('')} sx={{ borderRadius: 2 }}>
              {parseError}
            </Alert>
          )}

          {/* Preview table */}
          {parsedRows.length > 0 && !serverResult && (
            <Box>
              <Typography sx={{ fontWeight: 700, fontSize: 14, mb: 1 }}>
                Попередній перегляд (до 50 рядків)
              </Typography>
              <TableContainer
                sx={{
                  maxHeight: 340,
                  border: `1px solid ${ROW_BORDER}`,
                  borderRadius: 2,
                }}
              >
                <Table size="small" stickyHeader>
                  <TableHead>
                    <TableRow>
                      {headers.map((h) => (
                        <TableCell
                          key={h}
                          sx={{
                            fontSize: 11,
                            fontWeight: 700,
                            textTransform: 'uppercase',
                            color: TEXT_MUTED,
                            bgcolor: '#F8FAFC',
                          }}
                        >
                          {h}
                        </TableCell>
                      ))}
                    </TableRow>
                  </TableHead>
                  <TableBody>
                    {previewRows.map((row, i) => (
                      <TableRow key={i}>
                        {headers.map((h) => (
                          <TableCell key={h} sx={{ fontSize: 13 }}>
                            {row[h] ?? ''}
                          </TableCell>
                        ))}
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </TableContainer>
            </Box>
          )}

          {/* Server result summary */}
          {serverResult && (
            <Stack spacing={1.5}>
              <Stack direction="row" spacing={2.5} alignItems="center" flexWrap="wrap">
                <Stack direction="row" spacing={0.75} alignItems="center" sx={{ color: SUCCESS }}>
                  <CheckCircleOutlinedIcon fontSize="small" />
                  <Typography sx={{ fontWeight: 700 }}>
                    Створено: {serverResult.created}
                  </Typography>
                </Stack>
                <Stack direction="row" spacing={0.75} alignItems="center" sx={{ color: PRIMARY }}>
                  <CheckCircleOutlinedIcon fontSize="small" />
                  <Typography sx={{ fontWeight: 700 }}>
                    Оновлено: {serverResult.updated || 0}
                  </Typography>
                </Stack>
                <Stack direction="row" spacing={0.75} alignItems="center" sx={{ color: serverResult.failed > 0 ? DANGER : TEXT_MUTED }}>
                  <ErrorOutlinedIcon fontSize="small" />
                  <Typography sx={{ fontWeight: 700 }}>
                    З помилками: {serverResult.failed}
                  </Typography>
                </Stack>
              </Stack>

              {serverResult.errors?.length > 0 && (
                <Box
                  sx={{
                    border: `1px solid ${ROW_BORDER}`,
                    borderRadius: 2,
                    maxHeight: 280,
                    overflow: 'auto',
                  }}
                >
                  <List dense disablePadding>
                    {serverResult.errors.map((e, i) => (
                      <ListItem
                        key={i}
                        sx={{
                          borderBottom:
                            i === serverResult.errors.length - 1
                              ? 'none'
                              : `1px solid ${ROW_BORDER}`,
                        }}
                      >
                        <ListItemText
                          primary={e.message}
                          primaryTypographyProps={{ fontSize: 13, color: DANGER }}
                        />
                      </ListItem>
                    ))}
                  </List>
                </Box>
              )}
            </Stack>
          )}
        </Stack>
      </DialogContent>

      <DialogActions sx={{ p: 2 }}>
        <Button
          onClick={onClose}
          disabled={isLoading}
          sx={{ color: TEXT_MUTED, textTransform: 'none', fontWeight: 700 }}
        >
          {serverResult ? 'Закрити' : 'Скасувати'}
        </Button>
        {!serverResult && (
          <Button
            onClick={handleImport}
            disabled={parsedRows.length === 0 || isLoading}
            startIcon={isLoading ? <CircularProgress size={16} sx={{ color: '#fff' }} /> : null}
            sx={{
              bgcolor: PRIMARY,
              color: '#fff',
              borderRadius: '999px',
              textTransform: 'none',
              fontWeight: 700,
              px: 3,
              '&:hover': { bgcolor: '#2C1FB0' },
              '&.Mui-disabled': { bgcolor: PRIMARY, color: '#fff', opacity: 0.5 },
            }}
          >
            Імпортувати {parsedRows.length} рядків
          </Button>
        )}
      </DialogActions>
    </Dialog>
  );
};

// =====================================================================
// CSV PARSER (RFC 4180 subset)
// =====================================================================
// Tiny hand-rolled parser. Pulling in PapaParse for ~30 lines feels
// excessive. Handles:
//   - quoted fields ("Київ, Україна")
//   - escaped quotes ("foo ""bar"" baz")
//   - CRLF + LF row separators
//   - leading UTF-8 BOM (matches what our backend exports)
// First non-empty row is the header; subsequent rows become objects
// keyed by header.
// =====================================================================
function parseCsv(input) {
  let text = input || '';
  if (text.charCodeAt(0) === 0xfeff) text = text.slice(1); // strip BOM

  const records = [];
  let cur = [];
  let field = '';
  let inQuotes = false;

  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (inQuotes) {
      if (ch === '"') {
        if (text[i + 1] === '"') {
          field += '"';
          i++;
        } else {
          inQuotes = false;
        }
      } else {
        field += ch;
      }
      continue;
    }
    if (ch === '"') {
      inQuotes = true;
      continue;
    }
    if (ch === ',') {
      cur.push(field);
      field = '';
      continue;
    }
    if (ch === '\r') {
      // Handle CRLF as one separator.
      if (text[i + 1] === '\n') i++;
      cur.push(field);
      records.push(cur);
      cur = [];
      field = '';
      continue;
    }
    if (ch === '\n') {
      cur.push(field);
      records.push(cur);
      cur = [];
      field = '';
      continue;
    }
    field += ch;
  }
  // Final field/record.
  if (field.length > 0 || cur.length > 0) {
    cur.push(field);
    records.push(cur);
  }
  // Drop empty trailing rows.
  while (records.length && records[records.length - 1].every((c) => c === '')) {
    records.pop();
  }
  if (records.length === 0) return [];
  const [headerRow, ...dataRows] = records;
  return dataRows.map((row) => {
    const obj = {};
    headerRow.forEach((h, idx) => {
      obj[h] = row[idx] ?? '';
    });
    return obj;
  });
}

export default ImportCsvModal;
