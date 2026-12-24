/*
 *  @Author: José Sánchez-Gallego (gallegoj@uw.edu)
 *  @Date: 2026-12-24
 *  @Filename: MacroStepper.tsx
 *  @License: BSD 3-clause (http://www.opensource.org/licenses/BSD-3-Clause)
 */

import { Box, Step, StepLabel, Stepper } from '@mui/material';
import { useStageStatus } from 'renderer/hooks';
import type { MacroName } from './macros';
import { getSteps } from './stages';

export default function MacroStepper({ macro }: { macro: MacroName }) {
  const steps = getSteps(macro, useStageStatus(macro));

  return (
    <Box sx={{ width: '100%', overflowX: 'auto', overflowY: 'hidden' }}>
      <Stepper alternativeLabel>
        {steps.map((step) => (
          <Step
            key={step.name}
            index={step.position}
            active={step.active}
            completed={step.completed}
            sx={{ minWidth: 56, px: 0.25 }}
          >
            <StepLabel error={step.failed} sx={{ userSelect: 'none' }}>
              {step.label}
            </StepLabel>
          </Step>
        ))}
      </Stepper>
    </Box>
  );
}
