import React, { useEffect, useMemo, useState } from 'react';
import {
  Alert,
  Box,
  CircularProgress,
  IconButton,
  MenuItem,
  Pagination,
  Stack,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  TextField,
  Tooltip,
  Typography,
} from '@mui/material';
import EditOutlinedIcon from '@mui/icons-material/EditOutlined';
import DeleteOutlineOutlinedIcon from '@mui/icons-material/DeleteOutlineOutlined';
import CheckRoundedIcon from '@mui/icons-material/CheckRounded';
import CloseRoundedIcon from '@mui/icons-material/CloseRounded';
import SearchOutlinedIcon from '@mui/icons-material/SearchOutlined';
import InputAdornment from '@mui/material/InputAdornment';

const PRIMARY = '#3525CD';
const TEXT_PRIMARY = '#151C22';
const TEXT_MUTED = '#64748B';
const ROW_BORDER = '#E5E7EB';
const ACTION_GREEN = '#16A34A';
const ACTION_RED = '#DC2626';
const HOVER_BG_FOOTER = '#F9FAFB';

/**
 * Generic table that switches a single row in/out of edit mode.
 *
 * Props
 *  - columns:         array of `{ key, label, type, required, refApiKey, labelKey, options }`
 *                     `options` is the dropdown source for `type === 'fk'`.
 *  - rows:            array of row objects from the backend (each must have an `id`).
 *  - addLabel:        text for the "+ Додати новий" footer button. Pass null to hide.
 *  - onCreate(draft): async — caller persists; should throw on error.
 *  - onUpdate(id, draft):    same.
 *  - onDelete(id):           same.
 *  - isLoading:       initial-load spinner.
 *  - errorMsg:        external error to display above the table (mutation failure).
 *  - rowsPerPage:     default 10.
 *
 * The table is intentionally not a controlled component for edit
 * state — the row in edit mode lives in local state. This keeps the
 * caller (the dictionary section) declarative: it only owns the data
 * and the mutation triggers.
 */
const InlineEditableTable = ({
  columns,
  rows,
  addLabel = '+ Додати новий',
  onCreate,
  onUpdate,
  onDelete,
  isLoading,
  errorMsg,
  rowsPerPage = 10,
}) => {
  const [editingId, setEditingId] = useState(null); // numeric row id | 'new' | null
  const [draft, setDraft] = useState({});
  const [busyId, setBusyId] = useState(null);
  const [localError, setLocalError] = useState('');
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState('');

  // Filter first, then paginate. Search is case-insensitive and
  // matches the *displayed* value of every visible column — that
  // means FK labels are searchable ("Київ") in addition to plain
  // text fields. Numeric/floor values are stringified for the same
  // reason. Empty query short-circuits the filter for performance.
  const filteredRows = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return rows || [];
    return (rows || []).filter((row) => {
      for (const c of columns) {
        let cell;
        if (c.type === 'fk') {
          cell =
            (c.labelKey && row[c.labelKey]) ||
            (c.options || []).find((o) => o.id === row[c.key])?.name ||
            '';
        } else {
          cell = row[c.key];
        }
        if (cell == null) continue;
        if (String(cell).toLowerCase().includes(q)) return true;
      }
      return false;
    });
  }, [rows, columns, search]);

  // Derived: pagination slice (over filtered set).
  const totalPages = Math.max(1, Math.ceil(filteredRows.length / rowsPerPage));
  const safePage = Math.min(page, totalPages);
  const pagedRows = useMemo(() => {
    const start = (safePage - 1) * rowsPerPage;
    return filteredRows.slice(start, start + rowsPerPage);
  }, [filteredRows, safePage, rowsPerPage]);

  // Snap back to page 1 whenever the search query changes so the
  // user doesn't end up on a now-empty page.
  useEffect(() => {
    setPage(1);
  }, [search]);

  // Reset edit state when the underlying dataset shape changes
  // (e.g. user navigates to another dictionary).
  useEffect(() => {
    setEditingId(null);
    setDraft({});
    setLocalError('');
    setPage(1);
  }, [columns]);

  const startEdit = (row) => {
    const initial = {};
    for (const c of columns) initial[c.key] = row[c.key] ?? '';
    setDraft(initial);
    setEditingId(row.id);
    setLocalError('');
  };

  const startCreate = () => {
    const initial = {};
    for (const c of columns) initial[c.key] = '';
    setDraft(initial);
    setEditingId('new');
    setLocalError('');
  };

  const cancelEdit = () => {
    setEditingId(null);
    setDraft({});
    setLocalError('');
  };

  // Client-side validation mirroring the backend's required-field
  // checks. We don't attempt to replicate maxLen here — the API will
  // reject it and we surface the message — but missing required
  // fields are common enough to catch eagerly.
  const validate = () => {
    for (const c of columns) {
      if (c.required) {
        const v = draft[c.key];
        if (v === '' || v == null) {
          setLocalError(`Поле «${c.label}» обовʼязкове`);
          return false;
        }
      }
    }
    setLocalError('');
    return true;
  };

  const handleSave = async () => {
    if (!validate()) return;
    setBusyId(editingId);
    try {
      if (editingId === 'new') {
        await onCreate(draft);
      } else {
        await onUpdate(editingId, draft);
      }
      setEditingId(null);
      setDraft({});
    } catch (err) {
      const msg =
        err?.data?.message ||
        err?.error ||
        'Не вдалося зберегти. Спробуйте ще раз.';
      setLocalError(Array.isArray(msg) ? msg.join('; ') : String(msg));
    } finally {
      setBusyId(null);
    }
  };

  const handleDelete = async (row) => {
    // The backend FK guard returns a friendly message; we just bubble
    // it up. No native confirm() — the UX brief uses a toast/banner.
    setBusyId(row.id);
    try {
      await onDelete(row.id);
    } catch (err) {
      const msg =
        err?.data?.message ||
        err?.error ||
        'Не вдалося видалити запис.';
      setLocalError(Array.isArray(msg) ? msg.join('; ') : String(msg));
    } finally {
      setBusyId(null);
    }
  };

  // ---- Per-cell renderer ----
  const renderViewCell = (row, col) => {
    if (col.type === 'fk') {
      // Prefer the denormalised `<labelKey>` from the GET payload;
      // fall back to a lookup against `col.options`. The fallback is
      // important right after a create when the cache hasn't refilled
      // yet but the option set is already present.
      const lbl =
        (col.labelKey && row[col.labelKey]) ||
        (col.options || []).find((o) => o.id === row[col.key])?.name ||
        '';
      return lbl || '—';
    }
    const v = row[col.key];
    if (v === null || v === undefined || v === '') return '—';
    return String(v);
  };

  const renderEditCell = (col) => {
    const value = draft[col.key] ?? '';
    if (col.type === 'fk') {
      return (
        <TextField
          select
          size="small"
          fullWidth
          value={value}
          onChange={(e) =>
            setDraft((d) => ({ ...d, [col.key]: e.target.value }))
          }
        >
          {!col.required && <MenuItem value="">—</MenuItem>}
          {(col.options || []).map((o) => (
            <MenuItem key={o.id} value={o.id}>
              {o.name}
            </MenuItem>
          ))}
        </TextField>
      );
    }
    return (
      <TextField
        size="small"
        fullWidth
        type={col.type === 'number' ? 'number' : 'text'}
        value={value}
        onChange={(e) =>
          setDraft((d) => ({ ...d, [col.key]: e.target.value }))
        }
        inputProps={col.type === 'number' ? { min: 0 } : {}}
      />
    );
  };

  // ---- Render ----
  if (isLoading) {
    return (
      <Box sx={{ display: 'flex', justifyContent: 'center', p: 6 }}>
        <CircularProgress />
      </Box>
    );
  }

  return (
    <Stack spacing={2}>
      {(errorMsg || localError) && (
        <Alert
          severity="error"
          onClose={() => setLocalError('')}
          sx={{ borderRadius: 2 }}
        >
          {errorMsg || localError}
        </Alert>
      )}

      {/* Search bar. Plain client-side filter — dictionaries are
          small enough that there's no need to push this to the
          server. Disabled while a row is in edit mode so the user
          can't filter their own draft out of view. */}
      <TextField
        size="small"
        placeholder="Пошук…"
        value={search}
        onChange={(e) => setSearch(e.target.value)}
        disabled={editingId != null}
        InputProps={{
          startAdornment: (
            <InputAdornment position="start">
              <SearchOutlinedIcon fontSize="small" sx={{ color: TEXT_MUTED }} />
            </InputAdornment>
          ),
        }}
        sx={{ maxWidth: 320, bgcolor: '#fff', borderRadius: 2 }}
      />

      <TableContainer
        sx={{
          bgcolor: '#fff',
          borderRadius: 1,
          border: `1px solid ${ROW_BORDER}`,
          overflow: 'hidden',
        }}
      >
        <Table>
          <TableHead>
            <TableRow sx={{ bgcolor: '#F8FAFC' }}>
              {columns.map((c) => (
                <TableCell
                  key={c.key}
                  sx={{
                    fontSize: 11,
                    fontWeight: 700,
                    color: TEXT_MUTED,
                    textTransform: 'uppercase',
                    letterSpacing: '0.08em',
                    borderBottom: `1px solid ${ROW_BORDER}`,
                  }}
                >
                  {c.label}
                </TableCell>
              ))}
              <TableCell
                align="right"
                sx={{
                  width: 120,
                  fontSize: 11,
                  fontWeight: 700,
                  color: TEXT_MUTED,
                  textTransform: 'uppercase',
                  letterSpacing: '0.08em',
                  borderBottom: `1px solid ${ROW_BORDER}`,
                }}
              >
                Дії
              </TableCell>
            </TableRow>
          </TableHead>

          <TableBody>
            {/* "New row" sits at the top in edit mode for visibility. */}
            {editingId === 'new' && (
              <TableRow sx={{ bgcolor: '#F5F3FF' }}>
                {columns.map((c) => (
                  <TableCell key={c.key} sx={{ borderBottom: `1px solid ${ROW_BORDER}` }}>
                    {renderEditCell(c)}
                  </TableCell>
                ))}
                <TableCell align="right" sx={{ borderBottom: `1px solid ${ROW_BORDER}` }}>
                  <Stack direction="row" spacing={0.5} justifyContent="flex-end">
                    <Tooltip title="Зберегти">
                      <span>
                        <IconButton
                          onClick={handleSave}
                          disabled={busyId === 'new'}
                          sx={{ bgcolor: ACTION_GREEN, color: '#fff', '&:hover': { bgcolor: '#15803D' } }}
                          size="small"
                        >
                          {busyId === 'new' ? (
                            <CircularProgress size={14} sx={{ color: '#fff' }} />
                          ) : (
                            <CheckRoundedIcon fontSize="small" />
                          )}
                        </IconButton>
                      </span>
                    </Tooltip>
                    <Tooltip title="Скасувати">
                      <IconButton onClick={cancelEdit} size="small" sx={{ color: TEXT_MUTED }}>
                        <CloseRoundedIcon fontSize="small" />
                      </IconButton>
                    </Tooltip>
                  </Stack>
                </TableCell>
              </TableRow>
            )}

            {pagedRows.length === 0 && editingId !== 'new' && (
              <TableRow>
                <TableCell
                  colSpan={columns.length + 1}
                  sx={{ textAlign: 'center', color: TEXT_MUTED, py: 6 }}
                >
                  Записів немає. Додайте перший за допомогою кнопки нижче.
                </TableCell>
              </TableRow>
            )}

            {pagedRows.map((row) => {
              const isEditing = editingId === row.id;
              return (
                <TableRow
                  key={row.id}
                  sx={{
                    bgcolor: isEditing ? '#F5F3FF' : '#fff',
                    '&:hover': { bgcolor: isEditing ? '#F5F3FF' : '#F9FAFB' },
                  }}
                >
                  {columns.map((c) => (
                    <TableCell
                      key={c.key}
                      sx={{
                        borderBottom: `1px solid ${ROW_BORDER}`,
                        color: TEXT_PRIMARY,
                        fontWeight: 500,
                      }}
                    >
                      {isEditing ? renderEditCell(c) : renderViewCell(row, c)}
                    </TableCell>
                  ))}
                  <TableCell
                    align="right"
                    sx={{ borderBottom: `1px solid ${ROW_BORDER}` }}
                  >
                    <Stack direction="row" spacing={0.5} justifyContent="flex-end">
                      {isEditing ? (
                        <>
                          <Tooltip title="Зберегти">
                            <span>
                              <IconButton
                                onClick={handleSave}
                                disabled={busyId === row.id}
                                sx={{
                                  bgcolor: ACTION_GREEN,
                                  color: '#fff',
                                  '&:hover': { bgcolor: '#15803D' },
                                }}
                                size="small"
                              >
                                {busyId === row.id ? (
                                  <CircularProgress size={14} sx={{ color: '#fff' }} />
                                ) : (
                                  <CheckRoundedIcon fontSize="small" />
                                )}
                              </IconButton>
                            </span>
                          </Tooltip>
                          <Tooltip title="Скасувати">
                            <IconButton onClick={cancelEdit} size="small" sx={{ color: TEXT_MUTED }}>
                              <CloseRoundedIcon fontSize="small" />
                            </IconButton>
                          </Tooltip>
                        </>
                      ) : (
                        <>
                          <Tooltip title="Редагувати">
                            <span>
                              <IconButton
                                onClick={() => startEdit(row)}
                                disabled={editingId != null}
                                size="small"
                                sx={{ color: PRIMARY }}
                              >
                                <EditOutlinedIcon fontSize="small" />
                              </IconButton>
                            </span>
                          </Tooltip>
                          <Tooltip title="Видалити">
                            <span>
                              <IconButton
                                onClick={() => handleDelete(row)}
                                disabled={editingId != null || busyId === row.id}
                                size="small"
                                sx={{ color: ACTION_RED }}
                              >
                                {busyId === row.id ? (
                                  <CircularProgress size={14} />
                                ) : (
                                  <DeleteOutlineOutlinedIcon fontSize="small" />
                                )}
                              </IconButton>
                            </span>
                          </Tooltip>
                        </>
                      )}
                    </Stack>
                  </TableCell>
                </TableRow>
              );
            })}

            {/* Footer: + Add new */}
            {addLabel && editingId !== 'new' && (
              <TableRow>
                <TableCell
                  colSpan={columns.length + 1}
                  onClick={startCreate}
                  sx={{
                    cursor: editingId != null ? 'not-allowed' : 'pointer',
                    color: editingId != null ? TEXT_MUTED : PRIMARY,
                    fontWeight: 700,
                    py: 2,
                    borderBottom: 'none',
                    '&:hover': {
                      bgcolor: editingId != null ? 'transparent' : HOVER_BG_FOOTER,
                    },
                  }}
                >
                  {addLabel}
                </TableCell>
              </TableRow>
            )}
          </TableBody>
        </Table>
      </TableContainer>

      {/* Pagination footer */}
      <Stack
        direction="row"
        alignItems="center"
        justifyContent="space-between"
        sx={{ px: 1 }}
      >
        <Typography sx={{ color: TEXT_MUTED, fontSize: 13 }}>
          {search.trim()
            ? `Знайдено ${filteredRows.length} з ${rows?.length || 0} записів`
            : `Показано ${pagedRows.length} з ${rows?.length || 0} записів`}
        </Typography>
        {totalPages > 1 && (
          <Pagination
            count={totalPages}
            page={safePage}
            onChange={(_, p) => setPage(p)}
            shape="rounded"
            color="primary"
          />
        )}
      </Stack>
    </Stack>
  );
};

export default InlineEditableTable;
