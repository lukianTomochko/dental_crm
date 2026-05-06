import React, { useMemo, useState } from 'react';
import { useSelector } from 'react-redux';
import { Tooltip } from '@mui/material';
import {
  Accordion,
  AccordionDetails,
  AccordionSummary,
  Avatar,
  Box,
  Button,
  Chip,
  CircularProgress,
  FormControl,
  IconButton,
  InputAdornment,
  MenuItem,
  Pagination,
  Paper,
  Select,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  TextField,
  Typography,
} from '@mui/material';
import AddIcon from '@mui/icons-material/Add';
import SearchIcon from '@mui/icons-material/Search';
import ExpandMoreIcon from '@mui/icons-material/ExpandMore';
import EditOutlinedIcon from '@mui/icons-material/EditOutlined';
import DeleteOutlineOutlinedIcon from '@mui/icons-material/DeleteOutlineOutlined';
import TuneOutlinedIcon from '@mui/icons-material/TuneOutlined';
import AccountBalanceOutlinedIcon from '@mui/icons-material/AccountBalanceOutlined';

import { useGetSystemUsersQuery } from '../features/api/apiSlice';
import CreateUserWizard from '../components/Modals/CreateUserWizard';
import DeleteUserModal from '../components/Modals/DeleteUserModal';

// ============================================================
//   STYLE TOKENS
// ============================================================
const PAGE_BG = '#F6FAFF';
const CARD_BG = '#FFFFFF';
const SOFT_BG = '#F8FAFC';
const TEXT_PRIMARY = '#151C22';
const TEXT_MUTED = '#64748B';
const BORDER = '#E2E8F0';
const PRIMARY = '#3525CD';
const DANGER = '#EF4444';

const CARD_RADIUS = 24;
const FIELD_RADIUS = 14;

// Role -> chip background/foreground. Stable, deterministic, falls
// back to a neutral slate for unknown roles.
const ROLE_STYLES = {
  Лікар: { bg: '#EEF2FF', fg: '#4338CA' },
  Адміністратор: { bg: '#FCE7F3', fg: '#BE185D' },
  'Менеджер з постачання': { bg: '#FFEDD5', fg: '#C2410C' },
  Системний: { bg: '#DCFCE7', fg: '#166534' },
};
const getRoleStyle = (role) =>
  ROLE_STYLES[role] || { bg: '#E2E8F0', fg: '#475569' };

// Initials from "Прізвище Імʼя [По-батькові]" → "ПІ" or single letter.
const initialsOf = (fullName = '') => {
  const parts = String(fullName).trim().split(/\s+/).filter(Boolean);
  if (!parts.length) return '?';
  const first = parts[0]?.[0] || '';
  const second = parts[1]?.[0] || '';
  return (first + second).toUpperCase();
};

// Ukrainian plural for "співробітник".
const pluralizeEmployees = (n) => {
  const abs = Math.abs(Number(n) || 0);
  const mod10 = abs % 10;
  const mod100 = abs % 100;
  if (mod10 === 1 && mod100 !== 11) return 'співробітник';
  if (mod10 >= 2 && mod10 <= 4 && (mod100 < 10 || mod100 >= 20)) return 'співробітники';
  return 'співробітників';
};

// "Показано N з Total користувачів" — same trick for the noun.
const pluralizeUsersGenitive = (n) => {
  const abs = Math.abs(Number(n) || 0);
  const mod10 = abs % 10;
  const mod100 = abs % 100;
  if (mod10 === 1 && mod100 !== 11) return 'користувача';
  if (mod10 >= 2 && mod10 <= 4 && (mod100 < 10 || mod100 >= 20)) return 'користувачів';
  return 'користувачів';
};

const CLINICS_PER_PAGE = 3;

// ============================================================
//   PAGE COMPONENT
// ============================================================
const UsersPage = () => {
  const [search, setSearch] = useState('');
  const [role, setRole] = useState('');
  const [clinicId, setClinicId] = useState('');
  const [page, setPage] = useState(1);

  // Wizard state covers BOTH create and edit — the same modal does
  // double duty depending on `wizardMode`.
  const [isWizardOpen, setIsWizardOpen] = useState(false);
  const [wizardMode, setWizardMode] = useState('create');
  const [editUid, setEditUid] = useState(null);

  // Delete confirmation modal state.
  const [deleteTarget, setDeleteTarget] = useState(null); // user object

  // The currently logged-in user's Firebase UID powers the
  // self-deletion safeguard — the row matching this UID hides its
  // delete button. The backend enforces the same rule via the
  // X-Current-Uid header (defence in depth).
  const currentUid = useSelector((s) => s.auth.user?.uid ?? null);

  const handleOpenCreate = () => {
    setWizardMode('create');
    setEditUid(null);
    setIsWizardOpen(true);
  };
  const handleOpenEdit = (user) => {
    // Belt-and-braces: even if the disabled button is somehow clicked
    // (custom DevTools, automation), refuse to open the wizard for
    // the current user. The backend enforces the same rule.
    if (currentUid && user?.uid === currentUid) return;
    setWizardMode('edit');
    setEditUid(user.uid);
    setIsWizardOpen(true);
  };
  const handleCloseWizard = () => {
    setIsWizardOpen(false);
    setEditUid(null);
  };

  const { data, isLoading, isFetching, isError } = useGetSystemUsersQuery({
    search: search || undefined,
    role: role || undefined,
    clinicId: clinicId || undefined,
  });

  const clinics = data?.clinics || [];
  const meta = data?.meta || {};
  const availableRoles = meta.availableRoles || [];
  const availableClinics = meta.availableClinics || [];
  const totalUsersUnfiltered = meta.totalUsersUnfiltered || 0;
  const totalUsersFiltered = meta.totalUsers || 0;

  // Visible users on this page (used for the "Показано X з Total" label).
  const totalPages = Math.max(1, Math.ceil(clinics.length / CLINICS_PER_PAGE));
  const safePage = Math.min(page, totalPages);
  const pagedClinics = useMemo(() => {
    const start = (safePage - 1) * CLINICS_PER_PAGE;
    return clinics.slice(start, start + CLINICS_PER_PAGE);
  }, [clinics, safePage]);

  const visibleUserCount = pagedClinics.reduce((s, c) => s + (c.userCount || 0), 0);

  const handleResetPage = () => setPage(1);

  return (
    <Box sx={{ minHeight: '100vh', bgcolor: PAGE_BG, p: { xs: 2, md: 0 } }}>
      {/* ===== HEADER ===== */}
      <Box
        sx={{
          display: 'flex',
          alignItems: { xs: 'flex-start', md: 'center' },
          justifyContent: 'space-between',
          flexDirection: { xs: 'column', md: 'row' },
          gap: 2,
          mb: 3,
        }}
      >
        <Box>
          <Typography
            variant="h4"
            sx={{ fontWeight: 800, color: TEXT_PRIMARY, letterSpacing: '-0.01em' }}
          >
            Користувачі системи
          </Typography>
          <Typography sx={{ color: TEXT_MUTED, mt: 0.5, fontSize: 14 }}>
            Управління доступом та ролями персоналу
          </Typography>
        </Box>

        <Button
          onClick={handleOpenCreate}
          startIcon={<AddIcon />}
          sx={{
            bgcolor: PRIMARY,
            color: '#fff',
            borderRadius: '999px',
            textTransform: 'none',
            fontWeight: 700,
            px: 3,
            py: 1.4,
            boxShadow: '0 8px 24px rgba(53, 37, 205, 0.25)',
            '&:hover': { bgcolor: '#2A1DB0' },
          }}
        >
          Створити користувача
        </Button>
      </Box>

      {/* ===== MAIN CARD ===== */}
      <Paper
        elevation={0}
        sx={{
          bgcolor: CARD_BG,
          borderRadius: `${CARD_RADIUS}px`,
          p: { xs: 2, md: 3.5 },
          boxShadow: '0 1px 2px rgba(15, 23, 42, 0.04)',
        }}
      >
        {/* ===== FILTERS ===== */}
        <Box
          sx={{
            display: 'grid',
            gridTemplateColumns: { xs: '1fr', md: '1fr 240px 240px' },
            gap: 2,
            mb: 3,
          }}
        >
          <TextField
            placeholder="Пошук за прізвищем або логіном"
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              handleResetPage();
            }}
            InputProps={{
              startAdornment: (
                <InputAdornment position="start">
                  <SearchIcon sx={{ color: TEXT_MUTED }} />
                </InputAdornment>
              ),
              sx: {
                bgcolor: SOFT_BG,
                borderRadius: `${FIELD_RADIUS}px`,
                '& fieldset': { border: 'none' },
              },
            }}
          />

          <FormControl>
            <Select
              displayEmpty
              value={role}
              onChange={(e) => {
                setRole(e.target.value);
                handleResetPage();
              }}
              startAdornment={
                <InputAdornment position="start" sx={{ ml: 0.5, mr: 1 }}>
                  <TuneOutlinedIcon sx={{ color: TEXT_MUTED, fontSize: 20 }} />
                </InputAdornment>
              }
              sx={{
                bgcolor: SOFT_BG,
                borderRadius: `${FIELD_RADIUS}px`,
                '& fieldset': { border: 'none' },
                '& .MuiSelect-select': { py: 1.5 },
              }}
              renderValue={(v) => (
                <Typography sx={{ color: TEXT_PRIMARY, fontWeight: 600, fontSize: 14 }}>
                  Роль: {v ? v : 'Всі'}
                </Typography>
              )}
            >
              <MenuItem value="">Всі ролі</MenuItem>
              {availableRoles.map((r) => (
                <MenuItem key={r} value={r}>
                  {r}
                </MenuItem>
              ))}
            </Select>
          </FormControl>

          <FormControl>
            <Select
              displayEmpty
              value={clinicId}
              onChange={(e) => {
                setClinicId(e.target.value);
                handleResetPage();
              }}
              startAdornment={
                <InputAdornment position="start" sx={{ ml: 0.5, mr: 1 }}>
                  <AccountBalanceOutlinedIcon sx={{ color: TEXT_MUTED, fontSize: 20 }} />
                </InputAdornment>
              }
              sx={{
                bgcolor: SOFT_BG,
                borderRadius: `${FIELD_RADIUS}px`,
                '& fieldset': { border: 'none' },
                '& .MuiSelect-select': { py: 1.5 },
              }}
              renderValue={(v) => {
                if (!v) {
                  return (
                    <Typography sx={{ color: TEXT_PRIMARY, fontWeight: 600, fontSize: 14 }}>
                      Всі філії
                    </Typography>
                  );
                }
                const c = availableClinics.find((x) => String(x.clinicId) === String(v));
                return (
                  <Typography sx={{ color: TEXT_PRIMARY, fontWeight: 600, fontSize: 14 }}>
                    {c?.clinicName || `Філія #${v}`}
                  </Typography>
                );
              }}
            >
              <MenuItem value="">Всі філії</MenuItem>
              {availableClinics.map((c) => (
                <MenuItem key={c.clinicId} value={c.clinicId}>
                  {c.clinicName}
                </MenuItem>
              ))}
            </Select>
          </FormControl>
        </Box>

        {/* ===== STATES ===== */}
        {isLoading && (
          <Box sx={{ display: 'flex', justifyContent: 'center', py: 6 }}>
            <CircularProgress sx={{ color: PRIMARY }} />
          </Box>
        )}

        {isError && !isLoading && (
          <Box sx={{ py: 4, textAlign: 'center' }}>
            <Typography sx={{ color: DANGER, fontWeight: 600 }}>
              Не вдалося завантажити користувачів. Перевірте підключення до Firebase.
            </Typography>
          </Box>
        )}

        {!isLoading && !isError && pagedClinics.length === 0 && (
          <Box sx={{ py: 6, textAlign: 'center' }}>
            <Typography sx={{ color: TEXT_MUTED, fontWeight: 500 }}>
              Користувачів за обраними фільтрами не знайдено.
            </Typography>
          </Box>
        )}

        {/* ===== ACCORDIONS ===== */}
        {!isLoading && !isError && pagedClinics.length > 0 && (
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2, opacity: isFetching ? 0.7 : 1 }}>
            {pagedClinics.map((clinic) => (
              <ClinicAccordion
                key={clinic.clinicId}
                clinic={clinic}
                currentUid={currentUid}
                onEdit={handleOpenEdit}
                onDelete={(user) => setDeleteTarget(user)}
              />
            ))}
          </Box>
        )}

        {/* ===== FOOTER (count + pagination) ===== */}
        {!isLoading && !isError && clinics.length > 0 && (
          <Box
            sx={{
              mt: 4,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              flexWrap: 'wrap',
              gap: 2,
            }}
          >
            <Typography sx={{ color: TEXT_MUTED, fontSize: 14 }}>
              Показано <strong style={{ color: TEXT_PRIMARY }}>{visibleUserCount}</strong> з{' '}
              <strong style={{ color: TEXT_PRIMARY }}>
                {totalUsersFiltered || totalUsersUnfiltered}
              </strong>{' '}
              {pluralizeUsersGenitive(totalUsersFiltered || totalUsersUnfiltered)}
            </Typography>

            <Pagination
              count={totalPages}
              page={safePage}
              onChange={(_, p) => setPage(p)}
              shape="rounded"
              sx={{
                '& .MuiPaginationItem-root': {
                  borderRadius: '999px',
                  fontWeight: 600,
                  color: TEXT_MUTED,
                },
                '& .Mui-selected': {
                  bgcolor: `${PRIMARY} !important`,
                  color: '#fff',
                },
              }}
            />
          </Box>
        )}
      </Paper>

      <CreateUserWizard
        open={isWizardOpen}
        mode={wizardMode}
        editUid={editUid}
        onClose={handleCloseWizard}
        onCreated={handleCloseWizard}
      />

      <DeleteUserModal
        open={!!deleteTarget}
        user={deleteTarget}
        onClose={() => setDeleteTarget(null)}
        onDeleted={() => setDeleteTarget(null)}
      />
    </Box>
  );
};

// ============================================================
//   CLINIC ACCORDION
// ============================================================
const ClinicAccordion = ({ clinic, currentUid, onEdit, onDelete }) => {
  const { clinicName, clinicAddress, userCount, users = [] } = clinic;

  // Compose "Назва (адреса)" label like in the wireframe.
  const headerLabel = clinicAddress ? `${clinicName} (${clinicAddress})` : clinicName;

  return (
    <Accordion
      defaultExpanded
      disableGutters
      elevation={0}
      sx={{
        bgcolor: SOFT_BG,
        borderRadius: `${CARD_RADIUS - 4}px !important`,
        border: `1px solid ${BORDER}`,
        '&:before': { display: 'none' },
        overflow: 'hidden',
      }}
    >
      <AccordionSummary
        expandIcon={<ExpandMoreIcon sx={{ color: TEXT_PRIMARY }} />}
        sx={{
          px: 3,
          py: 1.5,
          '& .MuiAccordionSummary-content': {
            display: 'flex',
            alignItems: 'center',
            gap: 1.5,
          },
        }}
      >
        <Typography sx={{ fontWeight: 700, color: TEXT_PRIMARY, fontSize: 16 }}>
          {headerLabel}
        </Typography>
        <Chip
          label={`${userCount} ${pluralizeEmployees(userCount)}`}
          size="small"
          sx={{
            bgcolor: '#E0E7FF',
            color: '#4338CA',
            fontWeight: 600,
            fontSize: 12,
            height: 24,
            borderRadius: '999px',
          }}
        />
      </AccordionSummary>

      <AccordionDetails sx={{ px: 0, pb: 0, pt: 0 }}>
        {users.length === 0 ? (
          <Box sx={{ py: 3, px: 3 }}>
            <Typography sx={{ color: TEXT_MUTED }}>У цій філії ще немає користувачів.</Typography>
          </Box>
        ) : (
          <TableContainer sx={{ bgcolor: CARD_BG }}>
            <Table size="medium">
              <TableHead>
                <TableRow sx={{ '& th': { borderBottom: `1px solid ${BORDER}` } }}>
                  <HeaderCell>ПІБ КОРИСТУВАЧА</HeaderCell>
                  <HeaderCell>СИСТЕМНА РОЛЬ</HeaderCell>
                  <HeaderCell>ЛОГІН</HeaderCell>
                  <HeaderCell>ПАРОЛЬ</HeaderCell>
                  <HeaderCell>ТЕЛЕФОН</HeaderCell>
                  <HeaderCell align="right">ДІЇ</HeaderCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {users.map((u) => (
                  <UserRow
                    key={u.uid}
                    user={u}
                    isSelf={!!currentUid && u.uid === currentUid}
                    onEdit={onEdit}
                    onDelete={onDelete}
                  />
                ))}
              </TableBody>
            </Table>
          </TableContainer>
        )}
      </AccordionDetails>
    </Accordion>
  );
};

// ============================================================
//   TABLE PIECES
// ============================================================
const HeaderCell = ({ children, align }) => (
  <TableCell
    align={align || 'left'}
    sx={{
      color: TEXT_MUTED,
      fontWeight: 700,
      fontSize: 11,
      letterSpacing: '0.06em',
      textTransform: 'uppercase',
      py: 1.5,
      bgcolor: CARD_BG,
    }}
  >
    {children}
  </TableCell>
);

const UserRow = ({ user, isSelf = false, onEdit, onDelete }) => {
  const { fullName, role, login, password, phone } = user;
  const roleStyle = getRoleStyle(role);

  return (
    <TableRow
      sx={{
        '&:last-of-type td': { borderBottom: 'none' },
        '& td': { borderBottom: `1px solid ${BORDER}`, py: 1.75 },
        '&:hover': { bgcolor: '#FAFBFC' },
      }}
    >
      <TableCell>
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5 }}>
          <Avatar
            sx={{
              width: 36,
              height: 36,
              bgcolor: '#E0E7FF',
              color: '#4338CA',
              fontSize: 13,
              fontWeight: 700,
            }}
          >
            {initialsOf(fullName)}
          </Avatar>
          <Typography sx={{ color: TEXT_PRIMARY, fontWeight: 700, fontSize: 14 }}>
            {fullName || '—'}
          </Typography>
        </Box>
      </TableCell>

      <TableCell>
        <Chip
          label={role || '—'}
          size="small"
          sx={{
            bgcolor: roleStyle.bg,
            color: roleStyle.fg,
            fontWeight: 600,
            fontSize: 12,
            borderRadius: '999px',
            px: 0.5,
          }}
        />
      </TableCell>

      <TableCell>
        <Typography
          sx={{
            color: TEXT_PRIMARY,
            fontFamily: 'ui-monospace, SFMono-Regular, Menlo, monospace',
            fontSize: 13,
          }}
        >
          {login || '—'}
        </Typography>
      </TableCell>

      <TableCell>
        <Typography
          sx={{
            color: TEXT_MUTED,
            fontFamily: 'ui-monospace, SFMono-Regular, Menlo, monospace',
            fontSize: 13,
          }}
        >
          {password || '—'}
        </Typography>
      </TableCell>

      <TableCell>
        <Typography sx={{ color: TEXT_PRIMARY, fontSize: 14 }}>{phone || '—'}</Typography>
      </TableCell>

      <TableCell align="right">
        <Box sx={{ display: 'flex', justifyContent: 'flex-end', gap: 0.5 }}>
          {/* Self-editing safeguard — same rationale as the self-delete
              guard below. The backend rejects PUT /users/<own-uid>
              with 403 as a defence-in-depth measure. */}
          {isSelf ? (
            <Tooltip title="Ви не можете редагувати власний обліковий запис">
              <span>
                <IconButton size="small" disabled sx={{ color: TEXT_MUTED }}>
                  <EditOutlinedIcon fontSize="small" />
                </IconButton>
              </span>
            </Tooltip>
          ) : (
            <IconButton
              onClick={() => onEdit?.(user)}
              size="small"
              sx={{
                color: PRIMARY,
                '&:hover': { bgcolor: '#EEF2FF' },
              }}
            >
              <EditOutlinedIcon fontSize="small" />
            </IconButton>
          )}
          {/* Self-deletion safeguard: render a disabled, tooltipped
              button on the logged-in user's own row instead of hiding
              it altogether — the explanation is more useful than a
              missing control. The backend enforces the same rule. */}
          {isSelf ? (
            <Tooltip title="Ви не можете видалити власний обліковий запис">
              <span>
                <IconButton size="small" disabled sx={{ color: TEXT_MUTED }}>
                  <DeleteOutlineOutlinedIcon fontSize="small" />
                </IconButton>
              </span>
            </Tooltip>
          ) : (
            <IconButton
              onClick={() => onDelete?.(user)}
              size="small"
              sx={{
                color: DANGER,
                '&:hover': { bgcolor: '#FEE2E2' },
              }}
            >
              <DeleteOutlineOutlinedIcon fontSize="small" />
            </IconButton>
          )}
        </Box>
      </TableCell>
    </TableRow>
  );
};

export default UsersPage;
