import React from 'react';
import {
  Box,
  MenuItem,
  Select,
  Stack,
  TextField,
  ToggleButton,
  ToggleButtonGroup,
  Typography,
} from '@mui/material';

const TEXT_PRIMARY = '#151C22';
const TEXT_MUTED = '#64748B';
const PRIMARY = '#3525CD';
const BORDER = '#E5E7EB';

const ALL_GRANULARITIES = [
  { value: 'day', label: 'День' },
  { value: 'week', label: 'Тиждень' },
  { value: 'month', label: 'Місяць' },
  { value: 'year', label: 'Рік' },
];

/**
 * Global filter bar shared by both dashboards.
 *
 * The set of visible dimension dropdowns is controlled by `dimensions`
 * (one of `'cancellations' | 'supply'`) so this single component
 * powers both Dashboard A and Dashboard B without branching markup
 * in the parent.
 *
 * `onChange` receives a partial patch (e.g. `{ clinicId: 3 }`) which
 * the parent merges into its filter state. This shape lets the
 * cleared "Усі" option (`value=""`) propagate as a falsy value the
 * `apiSlice` helper drops from the query string.
 */
const FilterBar = ({
  dimensions, // 'cancellations' | 'supply'
  filters,
  options, // { clinics, cities, materialCategories, doctorSpecializations, procedureCategories }
  onChange,
  showGranularity = true,
  granularityOptions, // optional override for Dashboard B which only supports month/year
}) => {
  const opts = options || {
    clinics: [],
    cities: [],
    materialCategories: [],
    doctorSpecializations: [],
    procedureCategories: [],
  };

  const isCancel = dimensions === 'cancellations';
  const granOpts = granularityOptions || ALL_GRANULARITIES;

  return (
    <Box
      sx={{
        p: 2,
        bgcolor: '#fff',
        borderRadius: 2,
        border: `1px solid ${BORDER}`,
        mb: 2,
      }}
    >
      <Stack direction="row" spacing={1.5} flexWrap="wrap" useFlexGap rowGap={1.5}>
        {/* Date range */}
        <FilterField label="Від">
          <TextField
            type="date"
            size="small"
            value={filters.startDate || ''}
            onChange={(e) => onChange({ startDate: e.target.value || null })}
            sx={{ minWidth: 150 }}
          />
        </FilterField>
        <FilterField label="До">
          <TextField
            type="date"
            size="small"
            value={filters.endDate || ''}
            onChange={(e) => onChange({ endDate: e.target.value || null })}
            sx={{ minWidth: 150 }}
          />
        </FilterField>

        {/* Common: Clinic */}
        <FilterField label="Клініка">
          <DimSelect
            value={filters.clinicId}
            onChange={(v) => onChange({ clinicId: v })}
            options={opts.clinics}
          />
        </FilterField>

        {/* Cancellations-only filters */}
        {isCancel && (
          <>
            <FilterField label="Спеціалізація">
              {/* Same name-based contract as procedure category —
                  `Dim_Doctor` carries only `DoctorSpecializationName`,
                  so the FE emits the name instead of a numeric ID. */}
              <DimSelect
                value={filters.doctorSpecializationName}
                onChange={(v) => onChange({ doctorSpecializationName: v })}
                options={opts.doctorSpecializations}
                valueKey="name"
              />
            </FilterField>
            <FilterField label="Категорія процедур">
              {/* The DWH stores procedure category as a NAME string
                  on `Dim_Procedure.ProcedureCategoryName` — there is
                  no `ProcedureCategoryId` column. So we send the
                  category NAME as the filter value. The dropdown
                  still uses OLTP `ProcedureCategories` for the option
                  list (single source of truth for spelling). */}
              <DimSelect
                value={filters.procedureCategoryName}
                onChange={(v) => onChange({ procedureCategoryName: v })}
                options={opts.procedureCategories}
                valueKey="name"
              />
            </FilterField>
          </>
        )}

        {/* Supply-only filters */}
        {!isCancel && (
          <>
            <FilterField label="Місто">
              <DimSelect
                value={filters.cityId}
                onChange={(v) => onChange({ cityId: v })}
                options={opts.cities}
              />
            </FilterField>
            <FilterField label="Категорія матеріалу">
              <DimSelect
                value={filters.materialCategoryId}
                onChange={(v) => onChange({ materialCategoryId: v })}
                options={opts.materialCategories}
              />
            </FilterField>
          </>
        )}

        {/* Granularity toggle */}
        {!isCancel && showGranularity && (
          <FilterField label="Деталізація">
            <ToggleButtonGroup
              exclusive
              size="small"
              value={filters.granularity || 'month'}
              onChange={(_, v) => v && onChange({ granularity: v })}
              sx={{ bgcolor: '#fff' }}
            >
              {granOpts.map((g) => (
                <ToggleButton
                  key={g.value}
                  value={g.value}
                  sx={{
                    textTransform: 'none',
                    fontWeight: 600,
                    px: 1.5,
                    '&.Mui-selected': {
                      bgcolor: PRIMARY,
                      color: '#fff',
                      '&:hover': { bgcolor: '#2C1FB0' },
                    },
                  }}
                >
                  {g.label}
                </ToggleButton>
              ))}
            </ToggleButtonGroup>
          </FilterField>
        )}
      </Stack>
    </Box>
  );
};

const FilterField = ({ label, children }) => (
  <Box>
    <Typography sx={{ fontSize: 11, color: TEXT_MUTED, fontWeight: 700, mb: 0.5, textTransform: 'uppercase' }}>
      {label}
    </Typography>
    {children}
  </Box>
);

/**
 * `valueKey` lets the caller decide what gets emitted to the parent
 * filter state — `'id'` (default) for the usual numeric foreign-key
 * filters, `'name'` for cases like procedure category where the DWH
 * has no integer surrogate (it stores the category as a free-text
 * column on `Dim_Procedure`). The displayed label is always `name`.
 */
const DimSelect = ({ value, onChange, options, valueKey = 'id' }) => (
  <Select
    size="small"
    value={value ?? ''}
    onChange={(e) => onChange(e.target.value || null)}
    displayEmpty
    sx={{ minWidth: 180, bgcolor: '#fff', color: TEXT_PRIMARY }}
  >
    <MenuItem value="">Усі</MenuItem>
    {(options || []).map((o) => (
      <MenuItem key={o.id} value={o[valueKey]}>
        {o.name}
      </MenuItem>
    ))}
  </Select>
);

export default FilterBar;
