import React, { useMemo, useState } from 'react';
import {
  Box,
  Stack,
  Typography,
} from '@mui/material';

import { SIDEBAR_GROUPS, DICTIONARY_CONFIGS } from './dictionariesConfig';
import InlineDictionarySection from './sections/InlineDictionarySection';
import ProceduresSection from './sections/ProceduresSection';

// Brand tokens — matched to the MainLayout palette so the page feels
// integrated with the rest of the CRM. Kept inline (not exported)
// because none of the dictionary sections need them externally.
const PRIMARY = '#3525CD';
const TEXT_PRIMARY = '#151C22';
const TEXT_MUTED = '#64748B';
const SIDEBAR_BG = '#FFFFFF';
const HOVER_BG = '#F1F5FF';
const ACTIVE_BG = '#EAE6FE';

/**
 * Top-level "Довідники системи" page.
 *
 * Layout: secondary sidebar (left, ~240 px) for dictionary nav, main
 * content area (right) hosting either the generic `InlineDictionarySection`
 * for inline-edit tables or the bespoke `ProceduresSection` for the
 * accordion view. Selection state lives entirely in this component —
 * no router params needed because the dictionaries are short-lived
 * navigation, not deep-linked entities.
 *
 * The sidebar is built from `SIDEBAR_GROUPS` (config-driven) so adding
 * a new dictionary is a one-liner: add it to the registry, the
 * config, and (optionally) a SIDEBAR_GROUPS entry.
 */
const DictionariesPage = () => {
  // Default to the first non-hidden item.
  const firstApiKey = useMemo(() => {
    for (const group of SIDEBAR_GROUPS) {
      for (const item of group.items) {
        if (!item.hidden) return item.apiKey;
      }
    }
    return null;
  }, []);
  const [activeKey, setActiveKey] = useState(firstApiKey);

  const activeConfig = activeKey ? DICTIONARY_CONFIGS[activeKey] : null;

  return (
    <Box sx={{ display: 'flex', minHeight: 'calc(100vh - 64px)', alignItems: 'stretch' }}>
      {/* ---------- Secondary sidebar ---------- */}
      <Box
        sx={{
          width: 260,
          flexShrink: 0,
          bgcolor: SIDEBAR_BG,
          borderRight: '1px solid #E5E7EB',
          py: 3,
          px: 2.5,
        }}
      >
        <Typography
          sx={{
            fontWeight: 800,
            fontSize: 18,
            color: TEXT_PRIMARY,
            mb: 3,
            px: 1.5,
          }}
        >
          Довідники системи
        </Typography>

        <Stack spacing={2.5}>
          {SIDEBAR_GROUPS.map((group) => {
            // Hide entire groups whose items are all hidden — keeps
            // the sidebar tidy if a dictionary becomes read-only.
            const visibleItems = group.items.filter((i) => !i.hidden);
            if (visibleItems.length === 0) return null;
            return (
              <Box key={group.title}>
                <Typography
                  sx={{
                    fontSize: 11,
                    fontWeight: 700,
                    color: TEXT_MUTED,
                    textTransform: 'uppercase',
                    letterSpacing: '0.08em',
                    px: 1.5,
                    mb: 0.75,
                  }}
                >
                  {group.title}
                </Typography>
                <Stack spacing={0.25}>
                  {visibleItems.map((item) => {
                    const isActive = activeKey === item.apiKey;
                    return (
                      <Box
                        key={item.apiKey}
                        onClick={() => setActiveKey(item.apiKey)}
                        sx={{
                          cursor: 'pointer',
                          px: 1.5,
                          py: 1,
                          borderRadius: 2,
                          fontSize: 14,
                          fontWeight: isActive ? 700 : 500,
                          color: isActive ? PRIMARY : TEXT_PRIMARY,
                          bgcolor: isActive ? ACTIVE_BG : 'transparent',
                          borderLeft: isActive
                            ? `3px solid ${PRIMARY}`
                            : '3px solid transparent',
                          pl: isActive ? 1.25 : 1.5,
                          transition: 'background-color 120ms',
                          '&:hover': {
                            bgcolor: isActive ? ACTIVE_BG : HOVER_BG,
                          },
                        }}
                      >
                        {item.title}
                      </Box>
                    );
                  })}
                </Stack>
              </Box>
            );
          })}
        </Stack>
      </Box>

      {/* ---------- Main content ---------- */}
      <Box sx={{ flex: 1, p: 4, bgcolor: '#F6FAFF' }}>
        {!activeConfig ? (
          <Typography sx={{ color: TEXT_MUTED }}>
            Оберіть довідник зліва.
          </Typography>
        ) : activeConfig.kind === 'custom' && activeConfig.apiKey === 'procedures' ? (
          <ProceduresSection config={activeConfig} />
        ) : (
          <InlineDictionarySection config={activeConfig} />
        )}
      </Box>
    </Box>
  );
};

export default DictionariesPage;
