/*
 *  @Author: José Sánchez-Gallego (gallegoj@uw.edu)
 *  @Date: 2026-12-24
 *  @Filename: useWarnings.tsx
 *  @License: BSD 3-clause (http://www.opensource.org/licenses/BSD-3-Clause)
 */

import { Box, Typography } from '@mui/material';
import { isGuiding } from 'renderer/guiderStatus';
import { useFeedback, useIsExposing, useKeyword } from 'renderer/hooks';

interface Question {
  title: string;
  accept: string;
  /** What is going to happen. If set, it asks even if there are no reasons. */
  description?: string;
  /** Shown below the reasons. */
  command?: string;
  /** Other reasons to ask. */
  warnings?: string[];
}

/**
 * Returns a function that asks the user before moving the telescope, but only if it may
 * not be a good moment or the question has a description. It resolves to `null` if they do not want to continue.
 */
export default function useWarnings() {
  const { confirm } = useFeedback();
  const exposing = useIsExposing();
  const guiding = isGuiding(useKeyword('cherno.guider_status'));

  return async ({
    title,
    accept,
    description,
    command,
    warnings = [],
  }: Question) => {
    const reasons = [
      exposing && 'A spectrograph is exposing.',
      guiding && 'The guider is running.',
      ...warnings,
    ].filter((reason) => reason !== false);
    if (reasons.length === 0 && !description) return true;

    const accepted = await confirm({
      title,
      message: (
        <>
          {description && <Box>{description}</Box>}
          {reasons.map((reason) => (
            <Box key={reason} sx={{ color: 'warning.main' }}>
              {reason}
            </Box>
          ))}
          {command && (
            <Typography
              variant='caption'
              component='div'
              sx={{ pt: 1, overflowWrap: 'anywhere' }}
            >
              {command}
            </Typography>
          )}
        </>
      ),
      accept,
    });
    return accepted || null;
  };
}
