/*
 *  @Author: José Sánchez-Gallego (gallegoj@uw.edu)
 *  @Date: 2026-12-24
 *  @Filename: FocusPlot.tsx
 *  @License: BSD 3-clause (http://www.opensource.org/licenses/BSD-3-Clause)
 */

import { Box, Typography, useTheme } from '@mui/material';
import { ChartsClipPath } from '@mui/x-charts/ChartsClipPath';
import { ChartsContainer } from '@mui/x-charts/ChartsContainer';
import { ChartsGrid } from '@mui/x-charts/ChartsGrid';
import { ChartsReferenceLine } from '@mui/x-charts/ChartsReferenceLine';
import { ChartsTooltip } from '@mui/x-charts/ChartsTooltip';
import { ChartsXAxis } from '@mui/x-charts/ChartsXAxis';
import { ChartsYAxis } from '@mui/x-charts/ChartsYAxis';
import { LinePlot } from '@mui/x-charts/LineChart';
import { ScatterPlot } from '@mui/x-charts/ScatterChart';
import React from 'react';
import { BosonHeader } from 'renderer/components';
import { useKeywords, useObservatory } from 'renderer/hooks';
import { getNumber } from 'renderer/keywords';
import {
  fitCurve,
  getLimits,
  parseFocusData,
  parseFocusFit,
  getSecFocusKeyword,
} from './focus';

export default function FocusPlot() {
  const theme = useTheme();
  const clipId = React.useId();
  const secFocusName = getSecFocusKeyword(useObservatory());
  const keywords = useKeywords([
    'cherno.focus_data',
    'cherno.focus_fit',
    secFocusName,
  ]);

  const data = keywords['cherno.focus_data'];
  const points = parseFocusData(data);
  const limits = getLimits(data, points);
  const fit = parseFocusFit(keywords['cherno.focus_fit']);
  const curve = fit && fitCurve(fit, limits.x);
  const secFocus = getNumber(keywords[secFocusName]);

  const tickStyle = {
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
        <Typography variant='h6' noWrap>
          Secondary focus: {secFocus ?? 'N/A'}
        </Typography>
      </BosonHeader>
      <Typography
        variant='caption'
        color='text.secondary'
        sx={{ px: 2, pt: 1, textAlign: 'right' }}
      >
        {fit?.offset === undefined
          ? 'No focus fit'
          : `Best focus offset: ${fit.offset.toFixed(2)} µm`}
      </Typography>
      <Box sx={{ flexGrow: 1, minHeight: 0, px: 1, pb: 1 }}>
        <ChartsContainer
          skipAnimation
          margin={{ top: 8, right: 20, bottom: 4, left: 4 }}
          series={[
            ...(curve
              ? [
                  {
                    type: 'line' as const,
                    data: curve.y,
                    showMark: false,
                    disableHighlight: true,
                    color: theme.palette.text.secondary,
                  },
                ]
              : []),
            {
              type: 'scatter' as const,
              data: points.map(({ x, y }, id) => ({ x, y, id })),
              markerSize: 6,
              color: theme.palette.text.primary,
              valueFormatter: (
                value: { x: number; y: number } | null,
                { dataIndex }: { dataIndex: number }
              ) =>
                value &&
                `${points[dataIndex]?.camera}: offset ${value.x} µm, FWHM ${value.y}″`,
            },
          ]}
          xAxis={[
            {
              scaleType: 'linear',
              data: curve?.x,
              min: limits.x[0],
              max: limits.x[1],
              label: 'Offset (µm)',
              height: 52,
              tickLabelStyle: tickStyle,
            },
          ]}
          yAxis={[
            {
              min: limits.y[0],
              max: limits.y[1],
              label: 'FWHM (arcsec)',
              width: 56,
              tickLabelStyle: tickStyle,
            },
          ]}
        >
          <ChartsGrid horizontal />
          <ChartsClipPath id={clipId} />
          <g clipPath={`url(#${clipId})`}>
            <LinePlot />
            {fit?.offset !== undefined &&
              fit.offset >= limits.x[0] &&
              fit.offset <= limits.x[1] && (
                <ChartsReferenceLine
                  x={fit.offset}
                  lineStyle={{
                    stroke: theme.palette.text.secondary,
                    strokeDasharray: '8 5',
                    strokeWidth: 1.5,
                  }}
                />
              )}
          </g>
          <ScatterPlot />
          <ChartsXAxis />
          <ChartsYAxis />
          <ChartsTooltip trigger='item' />
        </ChartsContainer>
      </Box>
    </Box>
  );
}
