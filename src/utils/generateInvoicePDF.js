import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';

import { robotoRegularBase64 } from './fonts/RobotoRegular';

const stripDataUrlPrefix = (b64) => {
  if (typeof b64 !== 'string') return '';
  const commaIdx = b64.indexOf(',');
  if (b64.startsWith('data:') && commaIdx !== -1) {
    return b64.slice(commaIdx + 1).trim();
  }
  return b64.trim();
};

let fontRegistered = false;
const ensureFont = (doc) => {
  if (!fontRegistered) {
    const cleanBase64 = stripDataUrlPrefix(robotoRegularBase64);
    doc.addFileToVFS('Roboto-Regular.ttf', cleanBase64);
    doc.addFont('Roboto-Regular.ttf', 'Roboto', 'normal');
    fontRegistered = true;
  }
  doc.setFont('Roboto', 'normal');
};

const formatDate = (dateString) => {
  if (!dateString) return '—';
  const d = new Date(dateString);
  if (isNaN(d.getTime())) return '—';
  const pad = (n) => (n < 10 ? '0' + n : '' + n);
  return `${pad(d.getDate())}.${pad(d.getMonth() + 1)}.${d.getFullYear()} ${pad(d.getHours())}:${pad(d.getMinutes())}`;
};

const formatMoney = (amount) =>
  new Intl.NumberFormat('uk-UA', { maximumFractionDigits: 2 }).format(Number(amount) || 0);

export const generateInvoicePDF = (invoice, clinic = null) => {
  if (!invoice) return;

  const doc = new jsPDF('p', 'mm', 'a4');
  ensureFont(doc);

  const invoiceNumber = invoice.invoiceNumber || invoice.id || '—';
  const clinicName = clinic?.name || 'Стоматологічна клініка';

  // --- ШАПКА: Клініка ---
  doc.setFontSize(20);
  doc.text(clinicName, 14, 22);

  // Адреса / телефон під назвою (якщо є)
  doc.setFontSize(10);
  let headerY = 28;
  if (clinic?.address) {
    doc.text(clinic.address, 14, headerY);
    headerY += 5;
  }
  if (clinic?.phone) {
    doc.text(`Тел.: ${clinic.phone}`, 14, headerY);
    headerY += 5;
  }

  // --- НОМЕР ТА ДАТА РАХУНКУ ---
  const metaY = Math.max(headerY + 4, 38);
  doc.setFontSize(12);
  doc.text(`Рахунок: ${invoiceNumber}`, 14, metaY);
  doc.text(`Дата: ${formatDate(invoice.paymentDateTime || invoice.date)}`, 14, metaY + 6);

  // --- ДАНІ ПАЦІЄНТА ТА ЛІКАРЯ ---
  doc.text(`Пацієнт: ${invoice.patientName || '—'}`, 14, metaY + 18);
  doc.text(`Лікар: ${invoice.doctorName || '—'}`, 14, metaY + 24);

  // --- ТАБЛИЦЯ ПОСЛУГ ---
  const tableRows = (invoice.procedures || []).map((proc, index) => [
    index + 1,
    proc.name || 'Процедура',
    `${formatMoney(proc.price)} грн`,
  ]);

  autoTable(doc, {
    startY: metaY + 32,
    head: [['№', 'Назва послуги / процедури', 'Вартість']],
    body: tableRows,
    styles: { font: 'Roboto', fontStyle: 'normal', fontSize: 11 },
    headStyles: { font: 'Roboto', fontStyle: 'normal', fillColor: [53, 37, 205], textColor: 255 },
    bodyStyles: { font: 'Roboto', fontStyle: 'normal' },
    columnStyles: {
      0: { cellWidth: 12, halign: 'center' },
      2: { halign: 'right', cellWidth: 40 },
    },
  });

  // --- ПІДСУМОК ---
  const finalY = (doc.lastAutoTable && doc.lastAutoTable.finalY) || 65;
  doc.setFontSize(14);
  doc.text(`Загальна сума: ${formatMoney(invoice.amount)} грн`, 14, finalY + 15);

  doc.save(`Invoice_${invoiceNumber}.pdf`);
};