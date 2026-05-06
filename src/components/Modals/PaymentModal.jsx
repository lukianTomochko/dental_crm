import React, { useState, useMemo, useEffect } from 'react';
import {
  Dialog, Box, Typography, Button, IconButton, CircularProgress, Alert
} from '@mui/material';
import CloseIcon from '@mui/icons-material/Close';
import CheckCircleIcon from '@mui/icons-material/CheckCircle';
import PaymentsOutlinedIcon from '@mui/icons-material/PaymentsOutlined';
import CreditCardIcon from '@mui/icons-material/CreditCard';
import AccountBalanceIcon from '@mui/icons-material/AccountBalance';
import ReceiptLongIcon from '@mui/icons-material/ReceiptLong';
import {
  useGetPaymentMethodsQuery,
  usePayInvoiceMutation,
} from '../../features/api/apiSlice';

const formatCurrency = (amount) => {
  return new Intl.NumberFormat('uk-UA', { maximumFractionDigits: 0 }).format(amount || 0) + ' грн';
};

const formatTime = (dateString) => {
  if (!dateString) return '';
  try {
    const d = new Date(dateString);
    if (isNaN(d.getTime())) return '';
    const pad = (n) => (n < 10 ? '0' + n : n);
    return `${pad(d.getHours())}:${pad(d.getMinutes())}`;
  } catch {
    return '';
  }
};

// Маппінг назви методу оплати → іконка
const getPaymentIcon = (name = '') => {
  const n = name.toLowerCase();
  if (n.includes('готів') || n.includes('cash')) return PaymentsOutlinedIcon;
  if (n.includes('термін') || n.includes('картк') || n.includes('card') || n.includes('pos')) return CreditCardIcon;
  if (n.includes('перек') || n.includes('transfer') || n.includes('банк')) return AccountBalanceIcon;
  return ReceiptLongIcon;
};

const PaymentModal = ({ open, onClose, invoice }) => {
  const { data: paymentMethods = [], isLoading: methodsLoading } = useGetPaymentMethodsQuery(undefined, {
    skip: !open,
  });
  const [payInvoice, { isLoading: isPaying, error: payError }] = usePayInvoiceMutation();

  const [selectedMethodId, setSelectedMethodId] = useState(null);

  // Auto-select first method when methods arrive (or reset on reopen)
  useEffect(() => {
    if (open && paymentMethods.length > 0 && selectedMethodId == null) {
      setSelectedMethodId(paymentMethods[0].id);
    }
    if (!open) {
      setSelectedMethodId(null);
    }
  }, [open, paymentMethods, selectedMethodId]);

  const totalAmount = useMemo(() => {
    if (!invoice) return 0;
    if (typeof invoice.amount === 'number') return invoice.amount;
    return (invoice.procedures || []).reduce((sum, p) => sum + Number(p.price || 0), 0);
  }, [invoice]);

  const handleConfirm = async () => {
    if (!invoice?.appointmentId || !selectedMethodId) return;
    try {
      await payInvoice({
        appointmentId: invoice.appointmentId,
        paymentMethodId: selectedMethodId,
      }).unwrap();
      onClose();
    } catch (e) {
      // error is shown via payError below; keep modal open
    }
  };

  if (!invoice) return null;

  return (
    <Dialog
      open={open}
      onClose={isPaying ? undefined : onClose}
      maxWidth="sm"
      fullWidth
      PaperProps={{ sx: { borderRadius: '24px', p: 0, overflow: 'hidden' } }}
    >
      {/* HEADER */}
      <Box sx={{ px: 4, pt: 4, pb: 2, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <Typography sx={{ fontWeight: 800, fontSize: '1.4rem', color: '#151C22' }}>
          Проведення оплати
        </Typography>
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
          <Typography sx={{ color: '#8A94A6', fontSize: '0.95rem' }}>
            Прийом №{invoice.appointmentId}
          </Typography>
          <IconButton onClick={onClose} size="small" disabled={isPaying} sx={{ color: '#8A94A6' }}>
            <CloseIcon fontSize="small" />
          </IconButton>
        </Box>
      </Box>

      {/* DETAILS CARD */}
      <Box sx={{ px: 4, pb: 3 }}>
        <Box sx={{ bgcolor: '#F4F6FB', borderRadius: '20px', p: 3 }}>
          <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 2 }}>
            <Typography sx={{ color: '#464555', fontSize: '1rem' }}>Пацієнт:</Typography>
            <Typography sx={{ fontWeight: 800, color: '#151C22', fontSize: '1.05rem' }}>
              {invoice.patientName}
            </Typography>
          </Box>

          <Box sx={{ borderTop: '1px dashed #D9DDE3', mb: 2 }} />

          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1.25, mb: 2 }}>
            {(invoice.procedures || []).map((proc, idx) => {
              const time = formatTime(proc.time);
              const doctorShort = proc.doctorName || invoice.doctorName || '';
              return (
                <Box key={idx} sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 2 }}>
                  <Typography sx={{ color: '#464555', fontSize: '0.95rem', flex: 1 }}>
                    {time && <span>{time} • </span>}
                    {doctorShort && <span>{doctorShort} | </span>}
                    {proc.name}
                  </Typography>
                  <Box sx={{ flexGrow: 0, borderBottom: '1px dashed #D9DDE3', minWidth: '20px', flex: '0 0 30px', opacity: 0.6 }} />
                  <Typography sx={{ fontWeight: 800, color: '#151C22', whiteSpace: 'nowrap' }}>
                    {formatCurrency(proc.price)}
                  </Typography>
                </Box>
              );
            })}
          </Box>

          <Box sx={{ borderTop: '1px dashed #D9DDE3', mb: 2 }} />

          <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <Typography sx={{ fontWeight: 800, fontSize: '1.1rem', color: '#3525CD' }}>
              Разом до сплати:
            </Typography>
            <Typography sx={{ fontWeight: 800, fontSize: '1.5rem', color: '#3525CD' }}>
              {formatCurrency(totalAmount)}
            </Typography>
          </Box>
        </Box>
      </Box>

      {/* PAYMENT METHODS */}
      <Box sx={{ px: 4, pb: 3 }}>
        <Typography sx={{ color: '#8A94A6', fontSize: '0.7rem', fontWeight: 700, letterSpacing: '1px', textTransform: 'uppercase', mb: 1.5 }}>
          Спосіб оплати
        </Typography>

        {methodsLoading ? (
          <Box sx={{ display: 'flex', justifyContent: 'center', py: 3 }}>
            <CircularProgress size={28} />
          </Box>
        ) : (
          <Box
            sx={{
              display: 'flex',
              gap: 2,
              overflowX: 'auto',
              pb: 1,
              scrollSnapType: 'x mandatory',
              '&::-webkit-scrollbar': { height: '6px' },
              '&::-webkit-scrollbar-thumb': { bgcolor: '#E2E8F0', borderRadius: '3px' },
            }}
          >
            {paymentMethods.map((m) => {
              const Icon = getPaymentIcon(m.name);
              const selected = selectedMethodId === m.id;
              return (
                <Box
                  key={m.id}
                  onClick={() => setSelectedMethodId(m.id)}
                  sx={{
                    position: 'relative',
                    flex: '0 0 160px',
                    scrollSnapAlign: 'start',
                    border: selected ? '2px solid #3525CD' : '1.5px solid #E2E8F0',
                    bgcolor: selected ? 'rgba(53, 37, 205, 0.04)' : '#FFFFFF',
                    borderRadius: '20px',
                    px: 2,
                    py: 2.5,
                    display: 'flex',
                    flexDirection: 'column',
                    alignItems: 'center',
                    gap: 1.5,
                    cursor: 'pointer',
                    transition: 'all 0.2s',
                    '&:hover': { borderColor: '#3525CD' },
                  }}
                >
                  {selected && (
                    <CheckCircleIcon sx={{ position: 'absolute', top: 8, right: 8, color: '#3525CD', fontSize: 20 }} />
                  )}
                  <Box
                    sx={{
                      width: 56, height: 56, borderRadius: '50%',
                      bgcolor: selected ? '#3525CD' : '#F0F4F8',
                      display: 'flex', alignItems: 'center', justifyContent: 'center',
                      transition: 'all 0.2s',
                    }}
                  >
                    <Icon sx={{ color: selected ? '#FFFFFF' : '#8A94A6', fontSize: 28 }} />
                  </Box>
                  <Typography sx={{ fontWeight: 700, color: selected ? '#3525CD' : '#151C22', fontSize: '0.95rem' }}>
                    {m.name}
                  </Typography>
                </Box>
              );
            })}
          </Box>
        )}

        {payError && (
          <Alert severity="error" sx={{ mt: 2, borderRadius: '12px' }}>
            Не вдалося провести оплату. Спробуйте ще раз.
          </Alert>
        )}
      </Box>

      {/* FOOTER */}
      <Box sx={{ px: 4, py: 3, bgcolor: '#F8FAFC', display: 'flex', justifyContent: 'center', gap: 2 }}>
        <Button
          onClick={onClose}
          disabled={isPaying}
          sx={{
            color: '#464555', fontWeight: 700, textTransform: 'none',
            border: '1.5px solid #E2E8F0', borderRadius: '16px', px: 4, py: 1.25,
            '&:hover': { bgcolor: '#FFFFFF', borderColor: '#CBD5E1' }
          }}
        >
          Скасувати
        </Button>
        <Button
          onClick={handleConfirm}
          variant="contained"
          disabled={isPaying || !selectedMethodId}
          sx={{
            bgcolor: '#3525CD', color: '#FFFFFF', fontWeight: 700, textTransform: 'none',
            borderRadius: '16px', px: 4, py: 1.25,
            boxShadow: '0px 8px 20px rgba(53, 37, 205, 0.25)',
            '&:hover': { bgcolor: '#2B1EB3' },
            '&.Mui-disabled': { bgcolor: '#A8A0E8', color: '#FFFFFF' }
          }}
        >
          {isPaying ? <CircularProgress size={20} sx={{ color: '#FFFFFF' }} /> : 'Підтвердити оплату'}
        </Button>
      </Box>
    </Dialog>
  );
};

export default PaymentModal;
