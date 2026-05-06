// =====================================================================
// CSV download helper
// =====================================================================
// Wraps a CSV string in a Blob and triggers the standard "Save As"
// flow via an anchor click. Kept here (not inline) because we use
// the same pattern from both the inline-table section and the
// procedures section.
//
// Note: the backend already prepends a UTF-8 BOM, so Excel detects
// the encoding correctly without any additional handling here.
// =====================================================================
export function downloadCsv(csv, filename) {
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename || 'export.csv';
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  // Defer the revoke so Firefox/Edge get a chance to start the download.
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
