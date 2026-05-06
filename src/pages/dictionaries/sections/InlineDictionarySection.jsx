import React, { useEffect, useMemo, useState } from 'react';
import { Alert, Box, Button, Snackbar, Stack, Typography } from '@mui/material';
import FileDownloadOutlinedIcon from '@mui/icons-material/FileDownloadOutlined';
import FileUploadOutlinedIcon from '@mui/icons-material/FileUploadOutlined';

import {
  useGetDictionaryQuery,
  useCreateDictionaryItemMutation,
  useUpdateDictionaryItemMutation,
  useDeleteDictionaryItemMutation,
  useLazyExportDictionaryCsvQuery,
} from '../../../features/api/apiSlice';
import InlineEditableTable from '../InlineEditableTable';
import FkOptionsLoader from './FkOptionsLoader';
import ImportCsvModal from '../ImportCsvModal';
import { downloadCsv } from '../csvDownload';

const PRIMARY = '#3525CD';
const TEXT_PRIMARY = '#151C22';
const TEXT_MUTED = '#64748B';

/**
 * Generic section component for any "inline-edit" dictionary.
 *
 * Responsibilities:
 *  - Fetch the rows for `config.apiKey`.
 *  - Resolve dropdown options for every `type === 'fk'` column by
 *    asking the backend for the *referenced* dictionary. Dropdown
 *    options are cached separately so opening "Cities" doesn't refetch
 *    "Countries" if it's already loaded.
 *  - Wire create/update/delete to the generic mutations and surface
 *    errors via the `errorMsg` prop on the table.
 *
 * Why a separate component instead of inlining this in the page:
 *  - The page would otherwise have to know about RTK Query for every
 *    section, including the bespoke Procedures one.
 *  - Keeps the dictionary screen and the procedures screen at the
 *    same level of abstraction.
 */
const InlineDictionarySection = ({ config }) => {
  const { apiKey, title, subtitle, addLabel, columns } = config;

  const {
    data,
    isFetching,
    error: loadError,
  } = useGetDictionaryQuery(apiKey, { refetchOnMountOrArgChange: true });

  const [createItem] = useCreateDictionaryItemMutation();
  const [updateItem] = useUpdateDictionaryItemMutation();
  const [deleteItem] = useDeleteDictionaryItemMutation();

  // Lazy export — triggered on demand by the button. Runs through
  // RTK Query so the auth header (Bearer token) is still attached.
  const [triggerExport, { isFetching: isExporting }] =
    useLazyExportDictionaryCsvQuery();
  const [importOpen, setImportOpen] = useState(false);
  const [toast, setToast] = useState({ open: false, severity: 'success', message: '' });

  // Build the human-readable summary the user expects from a CSV
  // upsert. The backend's `failed` count drives severity — partial
  // success still shows as a warning so it's easy to spot the row
  // that didn't import without re-opening the modal.
  const handleImported = (result) => {
    if (!result) return;
    const created = result.created || 0;
    const updated = result.updated || 0;
    const failed = result.failed || 0;
    const message = `Створено: ${created}, Оновлено: ${updated}, З помилками: ${failed}`;
    setToast({
      open: true,
      severity: failed > 0 ? 'warning' : 'success',
      message,
    });
  };

  const handleExport = async () => {
    try {
      const csv = await triggerExport(apiKey).unwrap();
      downloadCsv(csv, `${apiKey}.csv`);
    } catch {
      // Export failures are rare; the lazy hook stores the error
      // already. Console-warn since this surface has no global toast.
      console.warn(`Failed to export ${apiKey}.csv`);
    }
  };

  // For every FK column we need a dropdown source. Done lazily through
  // the FkOptionsLoader children — that component subscribes to the
  // referenced dictionary via RTK Query and reports its items back.
  // We keep them in a state map keyed by column key.
  const [fkOptions, setFkOptions] = useState({});
  const fkColumns = useMemo(
    () => columns.filter((c) => c.type === 'fk' && c.refApiKey),
    [columns],
  );

  // Reset fkOptions when switching dictionary.
  useEffect(() => {
    setFkOptions({});
  }, [apiKey]);

  const enrichedColumns = useMemo(
    () =>
      columns.map((c) =>
        c.type === 'fk'
          ? { ...c, options: fkOptions[c.key] || [] }
          : c,
      ),
    [columns, fkOptions],
  );

  const handleCreate = async (draft) => {
    await createItem({ entity: apiKey, data: draft }).unwrap();
  };
  const handleUpdate = async (id, draft) => {
    await updateItem({ entity: apiKey, id, data: draft }).unwrap();
  };
  const handleDelete = async (id) => {
    await deleteItem({ entity: apiKey, id }).unwrap();
  };

  return (
    <Stack spacing={3}>
      {/* Header row + import/export actions */}
      <Stack
        direction="row"
        alignItems="flex-start"
        justifyContent="space-between"
        spacing={2}
      >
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
            disabled={isExporting || !data?.items?.length}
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
        </Stack>
      </Stack>

      {/* Hidden subscribers — one per FK column. Each renders nothing
          and just pumps options up to the parent state. */}
      {fkColumns.map((c) => (
        <FkOptionsLoader
          key={`${apiKey}::${c.key}`}
          apiKey={c.refApiKey}
          onLoaded={(items) =>
            setFkOptions((prev) => ({ ...prev, [c.key]: items }))
          }
        />
      ))}

      <InlineEditableTable
        columns={enrichedColumns}
        rows={data?.items || []}
        addLabel={addLabel}
        onCreate={handleCreate}
        onUpdate={handleUpdate}
        onDelete={handleDelete}
        isLoading={isFetching && !data}
        errorMsg={loadError ? 'Не вдалося завантажити довідник.' : ''}
      />

      <ImportCsvModal
        open={importOpen}
        entity={apiKey}
        entityTitle={title}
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

export default InlineDictionarySection;
