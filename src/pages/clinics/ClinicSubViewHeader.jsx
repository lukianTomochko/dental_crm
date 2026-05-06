import React from 'react';
import { Link as RouterLink } from 'react-router-dom';
import { Box, Button, Chip, Stack, Typography } from '@mui/material';
import ArrowBackIcon from '@mui/icons-material/ArrowBack';

// Shared header used by Staff / Schedule / Rooms detail views so the
// "Back to list" link, clinic title (with city) and section pill all
// look identical across pages. Children render whatever bespoke
// content the host page needs (count + primary button, etc.).
const ClinicSubViewHeader = ({
  clinic,
  pillLabel,
  showBackLink = true,
  children,
}) => (
  <Box sx={{ mb: 3 }}>
    {/* `space-between` + `flex: 1` on the title side + `flexShrink: 0`
        on the link guarantee the "Back to list" button is pinned to
        the right edge regardless of how long the clinic name is, and
        never stretches across the row. */}
    <Stack
      direction="row"
      alignItems="center"
      justifyContent="space-between"
      spacing={2}
      sx={{ width: '100%' }}
    >
      <Box sx={{ flex: 1, minWidth: 0 }}>
        {pillLabel && (
          <Chip
            label={pillLabel}
            size="small"
            sx={{
              bgcolor: '#EEF2FF',
              color: '#3525CD',
              fontWeight: 700,
              borderRadius: '999px',
              mb: 1.5,
            }}
          />
        )}
        <Typography variant="h4" sx={{ fontWeight: 800, color: '#151C22' }}>
          {clinic?.name || 'Клініка'}{' '}
          <Typography
            component="span"
            sx={{ fontWeight: 700, color: '#64748B', fontSize: 28 }}
          >
            {clinic?.city ? `(м. ${clinic.city})` : ''}
          </Typography>
        </Typography>
      </Box>

      {showBackLink && (
        <Button
          component={RouterLink}
          to="/clinics"
          startIcon={<ArrowBackIcon />}
          sx={{
            color: '#3525CD',
            textTransform: 'none',
            fontWeight: 700,
            // Lock the button to its content width and push it to the
            // far right; without these it stretches inside the flex row.
            flexShrink: 0,
            ml: 'auto',
            whiteSpace: 'nowrap',
          }}
        >
          Назад до списку
        </Button>
      )}
    </Stack>

    {children}
  </Box>
);

export default ClinicSubViewHeader;
