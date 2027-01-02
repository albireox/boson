/*
 *  @Author: José Sánchez-Gallego (gallegoj@uw.edu)
 *  @Date: 2026-12-24
 *  @Filename: FocusPlot.tsx
 *  @License: BSD 3-clause (http://www.opensource.org/licenses/BSD-3-Clause)
 */

import { alpha, Box, Paper, Stack, Typography, useTheme } from '@mui/material';
import { ChartsClipPath } from '@mui/x-charts/ChartsClipPath';
import { ChartsContainer } from '@mui/x-charts/ChartsContainer';
import { ChartsGrid } from '@mui/x-charts/ChartsGrid';
import { ChartsReferenceLine } from '@mui/x-charts/ChartsReferenceLine';
import { ChartsTooltip } from '@mui/x-charts/ChartsTooltip';
import { ChartsXAxis } from '@mui/x-charts/ChartsXAxis';
import { ChartsYAxis } from '@mui/x-charts/ChartsYAxis';
import { useXScale, useYScale } from '@mui/x-charts/hooks';
import { LinePlot } from '@mui/x-charts/LineChart';
import { ScatterPlot } from '@mui/x-charts/ScatterChart';
import React from 'react';
import {
  BosonHeader,
  SegmentedControl,
  Value,
  WindowTitle,
} from 'renderer/components';
import {
  useIsCurrent,
  useKeywords,
  useObservatory,
  useStore,
} from 'renderer/hooks';
import { getNumber } from 'renderer/keywords';
import {
  fitCurve,
  type FocusPoint,
  getLimits,
  parseFocusData,
  parseFocusFit,
  getSecFocusKeyword,
  toSecondary,
  type Units,
} from './focus';

const UNITS: Record<Units, string> = {
  secondary: 'Secondary',
  focalPlane: 'Focal plane',
};

const DESCRIPTIONS: Record<Units, string> = {
  secondary: 'Microns that the secondary has to move, as in the guider',
  focalPlane: 'Microns at the focal plane, as the heights of the cameras',
};

/** The radius of the points, with space for the number of the camera. */
const MARKER_SIZE = 8;

/**
 * Half of the height of the digits, to centre them. WebKit and Chrome do not agree on
 * `dominantBaseline`.
 */
const DIGIT_OFFSET = '0.365em';

const DASHED = {
  strokeDasharray: '6 4',
  strokeWidth: 1.5,
  shapeRendering: 'geometricPrecision',
} as const;

interface ItemProps {
  label: string;
  value: number | undefined;
  decimals: number;
  unit?: string;
  current: boolean;
  /** Whether to always write the sign. */
  isSigned?: boolean;
  /** The colour of its line in the plot. */
  color?: string;
  isDashed?: boolean;
}

/** A value and, if it is in the plot, its line. */
function Item(props: ItemProps) {
  const { label, value, decimals, unit = '', current, color } = props;
  const sign = props.isSigned && value !== undefined && value > 0 ? '+' : '';

  return (
    <Stack direction='row' spacing={0.75} sx={{ alignItems: 'center' }}>
      {color && (
        <svg width={16} height={2} aria-hidden>
          <line
            x2={16}
            y1={1}
            y2={1}
            stroke={color}
            strokeWidth={2}
            strokeDasharray={props.isDashed ? '4 2' : undefined}
          />
        </svg>
      )}
      <Typography variant='body2' color='textSecondary' noWrap>
        {label}
      </Typography>
      <Value current={current} sx={{ whiteSpace: 'nowrap' }}>
        {value === undefined ? '?' : `${sign}${value.toFixed(decimals)}${unit}`}
      </Value>
    </Stack>
  );
}

interface CameraMarkersProps {
  points: FocusPoint[];
  current: boolean;
}

/**
 * The points, with the number of the camera. They are over those of `ScatterPlot`, which
 * have the tooltip, and are opaque so that they can be read if they overlap.
 */
function CameraMarkers({ points, current }: CameraMarkersProps) {
  const theme = useTheme();
  const { palette } = theme;
  // The border is not that of the fit, so that they can be told apart.
  const [fill, border, text] = current
    ? [palette.info.main, palette.text.secondary, palette.text.primary]
    : Array<string>(3).fill(palette.text.disabled);
  const xScale = useXScale<'linear'>();
  const yScale = useYScale<'linear'>();

  return (
    <g
      pointerEvents='none'
      textAnchor='middle'
      style={{
        fontFamily: theme.typography.fontFamilyMono,
        fontSize: 11,
        fontWeight: 600,
      }}
    >
      {points.map(({ number, x, y }) => (
        <g key={number} transform={`translate(${xScale(x)}, ${yScale(y)})`}>
          {/* Opaque, to hide the lines, and with a tint as in the badges. */}
          <circle r={MARKER_SIZE + 1} fill={palette.background.paper} />
          <circle
            r={MARKER_SIZE + 1}
            fill={alpha(fill, 0.2)}
            stroke={border}
            strokeWidth={1.25}
          />
          <text dy={DIGIT_OFFSET} fill={text}>
            {number}
          </text>
        </g>
      ))}
    </g>
  );
}

/** The FWHM of each guide camera, which are at different heights, and the best focus. */
export default function FocusPlot() {
  const theme = useTheme();
  const { palette } = theme;
  const clipId = React.useId();
  const isCurrent = useIsCurrent();
  const observatory = useObservatory();
  const secFocusName = getSecFocusKeyword(observatory);
  const [units, setUnits] = useStore<Units>('focusPlot.units');
  const [sensitivities] = useStore<Partial<Record<string, number>>>(
    'focusPlot.sensitivity'
  );
  const sensitivity = sensitivities[observatory];
  const shownUnits = sensitivity ? units : 'focalPlane';
  const keywords = useKeywords([
    'cherno.focus_data',
    'cherno.focus_fit',
    secFocusName,
  ]);

  const data = keywords['cherno.focus_data'];
  const measured = parseFocusData(data);
  const original = {
    points: measured,
    limits: getLimits(data, measured),
    fit: parseFocusFit(keywords['cherno.focus_fit']),
  };
  const { points, limits, fit } =
    shownUnits === 'secondary' && sensitivity
      ? toSecondary(original.points, original.limits, original.fit, sensitivity)
      : original;
  const exposure = getNumber(data);
  const pointColor = isCurrent(data)
    ? palette.info.main
    : palette.text.disabled;

  const curve = fit && fitCurve(fit, limits.x);
  // The focus is not fitted in all the exposures, so it can be from a previous one.
  const isFitCurrent =
    isCurrent(keywords['cherno.focus_fit']) && fit?.exposure === exposure;

  const fitColor = isFitCurrent ? palette.info.main : palette.text.disabled;
  const bestColor = isFitCurrent ? palette.success.main : palette.text.disabled;

  const tickLabelStyle = {
    fontFamily: theme.typography.fontFamilyMono,
    fontSize: 11,
  };

  return (
    <Box
      component='main'
      sx={{
        display: 'flex',
        flexDirection: 'column',
        height: '100%',
        overflow: 'hidden',
      }}
    >
      <BosonHeader>
        <WindowTitle sx={{ flexGrow: 1 }}>Focus plot</WindowTitle>
        <Typography variant='caption' color='textSecondary' noWrap>
          Exposure #{exposure ?? '?'}
        </Typography>
        <Box sx={{ pl: 1, flexShrink: 0 }}>
          <SegmentedControl
            label='Units of the offsets'
            options={UNITS}
            descriptions={DESCRIPTIONS}
            disabledOptions={sensitivity ? [] : ['secondary']}
            value={shownUnits}
            onChange={(value) => setUnits(value as Units)}
          />
        </Box>
      </BosonHeader>
      <Box sx={{ display: 'flex', flexGrow: 1, minHeight: 0, px: 2, py: 1.5 }}>
        <Paper
          component='section'
          aria-label='Focus'
          variant='outlined'
          sx={{
            flexGrow: 1,
            minWidth: 0,
            display: 'flex',
            flexDirection: 'column',
            pt: 1,
          }}
        >
          <Stack
            direction='row'
            sx={{ flexWrap: 'wrap', columnGap: 2.5, rowGap: 0.25, px: 2 }}
          >
            <Item
              label='Secondary'
              value={getNumber(keywords[secFocusName])}
              decimals={1}
              unit=' μm'
              current={isCurrent(keywords[secFocusName])}
            />
            <Item
              label='Best focus'
              value={fit?.offset}
              decimals={1}
              unit=' μm'
              isSigned
              current={isFitCurrent}
              color={bestColor}
              isDashed
            />
            <Item
              label='Fitted FWHM'
              value={fit?.fwhm}
              decimals={2}
              unit='″'
              current={isFitCurrent}
              color={fitColor}
            />
            <Item
              label='R²'
              value={fit?.r2}
              decimals={2}
              current={isFitCurrent}
            />
          </Stack>
          <Box sx={{ flexGrow: 1, minHeight: 0, position: 'relative' }}>
            <ChartsContainer
              skipAnimation
              margin={{ top: 12, right: 20, bottom: 4, left: 4 }}
              series={[
                ...(curve
                  ? [
                      {
                        type: 'line' as const,
                        data: curve.y,
                        showMark: false,
                        disableHighlight: true,
                        color: fitColor,
                      },
                    ]
                  : []),
                {
                  type: 'scatter' as const,
                  data: points.map(({ x, y }, id) => ({ x, y, id })),
                  markerSize: MARKER_SIZE,
                  color: pointColor,
                  valueFormatter: (
                    value: { x: number; y: number } | null,
                    { dataIndex }: { dataIndex: number }
                  ) =>
                    value &&
                    `${points[dataIndex]?.camera}: offset ${value.x.toFixed(shownUnits === 'secondary' ? 1 : 0)} μm, FWHM ${value.y.toFixed(2)}″`,
                },
              ]}
              xAxis={[
                {
                  scaleType: 'linear',
                  data: curve?.x,
                  min: limits.x[0],
                  max: limits.x[1],
                  label: `${UNITS[shownUnits]} offset (μm)`,
                  height: 48,
                  tickLabelStyle,
                  // Without separators, as in the rest of the values.
                  valueFormatter: String,
                },
              ]}
              yAxis={[
                {
                  min: limits.y[0],
                  max: limits.y[1],
                  label: 'FWHM (″)',
                  width: 56,
                  tickLabelStyle,
                  tickNumber: 5,
                },
              ]}
            >
              <ChartsGrid horizontal />
              <ChartsReferenceLine
                x={0}
                lineStyle={{ stroke: palette.divider }}
              />
              <ChartsClipPath id={clipId} />
              <g clipPath={`url(#${clipId})`}>
                <LinePlot />
              </g>
              {fit?.offset !== undefined &&
                fit.offset >= limits.x[0] &&
                fit.offset <= limits.x[1] && (
                  <ChartsReferenceLine
                    x={fit.offset}
                    lineStyle={{ stroke: bestColor, ...DASHED }}
                  />
                )}
              <ScatterPlot />
              <CameraMarkers points={points} current={isCurrent(data)} />
              <ChartsXAxis />
              <ChartsYAxis />
              <ChartsTooltip trigger='item' />
            </ChartsContainer>
            {points.length === 0 && (
              <Typography
                variant='body2'
                color='textSecondary'
                sx={{
                  position: 'absolute',
                  top: '30%',
                  // In the middle of the plot, without the labels at the left.
                  left: '55%',
                  transform: 'translateX(-50%)',
                  px: 1,
                  bgcolor: 'background.paper',
                }}
              >
                No focus data
              </Typography>
            )}
          </Box>
        </Paper>
      </Box>
    </Box>
  );
}
