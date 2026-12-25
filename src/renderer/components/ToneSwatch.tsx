/*
 *  @Author: José Sánchez-Gallego (gallegoj@uw.edu)
 *  @Date: 2026-12-24
 *  @Filename: ToneSwatch.tsx
 *  @License: BSD 3-clause (http://www.opensource.org/licenses/BSD-3-Clause)
 */

import { Box } from '@mui/material';
import { alpha, type Theme } from '@mui/material/styles';
import { isProblem, type Tone } from './tones';

export function getToneColor(theme: Theme, tone: Tone) {
  return tone === 'off' || tone === 'unknown'
    ? theme.palette.text.disabled
    : theme.palette[tone].main;
}

/** The colour of a value, for `sx`. Only those that need attention have one. */
export function getTextColor(tone: Tone | undefined) {
  return tone && isProblem(tone) ? `${tone}.main` : undefined;
}

/** The fill and the line of an element with some state. Only the known ones are filled. */
export function getToneStyle(theme: Theme, tone: Tone) {
  const color = getToneColor(theme, tone);
  const opacity = { off: 0, unknown: 0, success: 0.3, info: 0.4, reading: 0.4 };
  return {
    fill: alpha(color, opacity[tone as keyof typeof opacity] ?? 0.75),
    stroke: color,
    strokeDasharray: tone === 'unknown' ? '3 2.5' : undefined,
  };
}

/** A small square with the colour of a state. */
export default function ToneSwatch({ tone }: { tone: Tone }) {
  return (
    <Box
      component='svg'
      aria-hidden
      viewBox='0 0 12 12'
      sx={(theme) => ({
        width: 12,
        height: 12,
        flexShrink: 0,
        display: 'block',
        '& rect': getToneStyle(theme, tone),
      })}
    >
      <rect x={1} y={1} width={10} height={10} rx={2.5} strokeWidth={1.25} />
    </Box>
  );
}
