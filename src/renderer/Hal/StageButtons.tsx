/*
 *  @Author: José Sánchez-Gallego (gallegoj@uw.edu)
 *  @Date: 2026-12-24
 *  @Filename: StageButtons.tsx
 *  @License: BSD 3-clause (http://www.opensource.org/licenses/BSD-3-Clause)
 */

import { Box, ButtonBase, CircularProgress, Stack } from '@mui/material';
import { Check, Minus, X } from 'lucide-react';
import { useIsCurrent, useKeyword, useStageStatus } from 'renderer/hooks';
import type { MacroName } from './macros';
import { getSteps, type Step, toggleStage } from './stages';
import useStageOrder from './useStageOrder';

function StepIcon({ step, current }: { step: Step; current: boolean }) {
  if (step.active) {
    return current ? (
      <CircularProgress size={14} thickness={6} color='info' />
    ) : (
      // It may not be running any more.
      '?'
    );
  }
  if (step.failed) {
    return (
      <Box sx={{ display: 'flex', color: 'error.main' }}>
        <X size={16} strokeWidth={3} />
      </Box>
    );
  }
  if (step.completed) {
    return (
      <Box sx={{ display: 'flex', color: 'success.main' }}>
        <Check size={16} strokeWidth={3} />
      </Box>
    );
  }
  // Those that run at the same time have the same number.
  return step.position + 1;
}

function getStateText(step: Step) {
  if (step.active) return 'running';
  if (step.failed) return 'failed';
  return step.completed ? 'finished' : '';
}

interface StageButtonsProps {
  macro: MacroName;
  selected?: string[];
  /** If missing the stages cannot be selected. */
  onChange?: (values: string[]) => void;
  /** The macro or the auto-pilot are running. */
  disabled?: boolean;
}

/** The stages of a macro and their state. Click on them to select which ones to run. */
export default function StageButtons(props: StageButtonsProps) {
  const { macro, selected = [], onChange, disabled } = props;
  const steps = getSteps(macro, useStageStatus(macro), useStageOrder(macro));
  const current = useIsCurrent()(useKeyword('hal.stage_status'));

  return (
    <Stack
      direction='row'
      role='group'
      aria-label='Stages'
      spacing={0.5}
      sx={{ flexGrow: 1, minWidth: 0 }}
    >
      {steps.map((step) => {
        const isButton = step.selectable && onChange !== undefined;
        // Only during the run. Afterwards they can be selected like the others.
        const isSkipped = step.skipped && disabled;
        const isSelected =
          isButton && !isSkipped && selected.includes(step.name);
        const state = isSkipped ? 'skipped' : getStateText(step);
        return (
          <ButtonBase
            key={step.name}
            component={isButton ? 'button' : 'div'}
            disabled={!isButton || disabled}
            aria-pressed={isButton ? isSelected : undefined}
            aria-label={state ? `${step.label}, ${state}` : step.label}
            onClick={() => onChange?.(toggleStage(selected, step.name))}
            sx={{
              flex: '1 1 auto',
              flexDirection: 'column',
              gap: 0.25,
              px: 0.5,
              py: 0.5,
              border: 1,
              borderColor: isSkipped
                ? 'transparent'
                : step.active && current
                  ? 'info.main'
                  : isSelected
                    ? 'text.primary'
                    : isButton
                      ? 'divider'
                      : 'transparent',
              borderRadius: 0.75,
              bgcolor: isSelected ? 'action.selected' : undefined,
              color:
                isSelected || step.active ? 'text.primary' : 'text.secondary',
              opacity: isSkipped ? 0.45 : 1,
              textDecoration: isSkipped ? 'line-through' : undefined,
              typography: 'body2',
              fontSize: 12.5,
              lineHeight: 1.3,
              whiteSpace: 'nowrap',
              '&:hover': { color: 'text.primary', bgcolor: 'action.hover' },
            }}
          >
            <Box
              sx={{
                display: 'flex',
                alignItems: 'center',
                height: 16,
                typography: 'caption',
              }}
            >
              {isSkipped ? (
                <Minus size={14} />
              ) : (
                <StepIcon step={step} current={current} />
              )}
            </Box>
            {step.label}
          </ButtonBase>
        );
      })}
    </Stack>
  );
}
