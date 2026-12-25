/*
 *  @Author: José Sánchez-Gallego (gallegoj@uw.edu)
 *  @Date: 2026-12-25
 *  @Filename: LineEditor.tsx
 *  @License: BSD 3-clause (http://www.opensource.org/licenses/BSD-3-Clause)
 */

import { alpha, Box, OutlinedInput, type Theme } from '@mui/material';
import React from 'react';

/** In pixels. */
const HEIGHT = 160;
const BAR_WIDTH = 3;

/** The same in the editor and in the lines, so that the text does not move. */
const getTextStyle = (theme: Theme) => ({
  fontFamily: theme.typography.fontFamilyMono,
  fontSize: 12.5,
  lineHeight: '20px',
});

interface LinesProps {
  label: string;
  text: string;
  current: number | null;
}

/** The text while something runs over its lines, when it cannot be edited. */
function Lines({ label, text, current }: LinesProps) {
  const container = React.useRef<HTMLDivElement>(null);
  const currentLine = React.useRef<HTMLDivElement>(null);
  React.useEffect(() => {
    const box = container.current;
    const line = currentLine.current;
    if (!box || !line) return;
    // Only this box, and not the window. It also shows the lines around the current one.
    const top = line.offsetTop - line.offsetHeight;
    const bottom = line.offsetTop + 2 * line.offsetHeight;
    if (top < box.scrollTop) box.scrollTop = top;
    else if (bottom > box.scrollTop + box.clientHeight) {
      box.scrollTop = bottom - box.clientHeight;
    }
  }, [current]);

  return (
    <Box
      ref={container}
      role='group'
      aria-label={label}
      sx={(theme) => ({
        ...getTextStyle(theme),
        position: 'relative',
        height: '100%',
        overflow: 'auto',
        // The border uses space here, but not in the editor.
        py: '7px',
        border: 1,
        borderColor: 'divider',
        borderRadius: 1,
      })}
    >
      {text.split('\n').map((line, index) => {
        const isCurrent = index === current;
        return (
          <Box
            // The lines do not change while this is shown.
            key={index}
            ref={isCurrent ? currentLine : undefined}
            aria-current={isCurrent ? 'step' : undefined}
            sx={{
              px: '11px',
              minHeight: 20,
              whiteSpace: 'pre-wrap',
              overflowWrap: 'anywhere',
              color: isCurrent ? 'text.primary' : 'text.secondary',
              ...(isCurrent && {
                bgcolor: (theme) => alpha(theme.palette.info.main, 0.14),
                // It does not use space, unlike a border.
                boxShadow: (theme) =>
                  `inset ${BAR_WIDTH}px 0 ${theme.palette.info.main}`,
              }),
            }}
          >
            {line}
          </Box>
        );
      })}
    </Box>
  );
}

interface LineEditorProps {
  label: string;
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  /** While it is running the text cannot be edited. */
  isRunning: boolean;
  /** The line that is running, from zero, which is highlighted. */
  current: number | null;
}

/** A box to write something in each line, such as commands, that shows which one is running. */
export default function LineEditor(props: LineEditorProps) {
  const { label, value, onChange, placeholder, isRunning, current } = props;
  return (
    <Box sx={{ height: HEIGHT }}>
      {isRunning ? (
        <Lines label={label} text={value} current={current} />
      ) : (
        <OutlinedInput
          fullWidth
          inputComponent='textarea'
          value={value}
          placeholder={placeholder}
          onChange={({ target }) => onChange(target.value)}
          inputProps={{
            'aria-label': label,
            spellCheck: false,
            autoCapitalize: 'off',
            autoCorrect: 'off',
          }}
          sx={(theme) => ({
            height: '100%',
            '& textarea': {
              ...getTextStyle(theme),
              boxSizing: 'border-box',
              height: '100%',
              px: 1.5,
              py: 1,
              resize: 'none',
            },
          })}
        />
      )}
    </Box>
  );
}
