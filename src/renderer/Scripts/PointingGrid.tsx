import { Box, Stack, Typography, useTheme } from '@mui/material';
import { useEffect, useRef } from 'react';
import type { GridPoint, StarState } from './pointing';

const size = 350;
const center = size / 2;
const radius = 145;

export default function PointingGrid({
  points,
  states,
}: {
  points: GridPoint[];
  states: Partial<Record<number, StarState>>;
}) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const theme = useTheme();

  useEffect(() => {
    const drawing = canvas.current;
    const ctx = drawing?.getContext('2d');
    if (!drawing || !ctx) return;
    const scale = window.devicePixelRatio || 1;
    drawing.width = size * scale;
    drawing.height = size * scale;
    ctx.scale(scale, scale);
    ctx.strokeStyle = theme.palette.divider;
    ctx.fillStyle = theme.palette.text.secondary;
    ctx.textAlign = 'center';
    ctx.font = '12px Roboto, sans-serif';

    for (let ring = 1; ring <= 6; ring += 1) {
      ctx.beginPath();
      ctx.arc(center, center, radius * ring / 6, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.beginPath();
    ctx.moveTo(center - radius, center);
    ctx.lineTo(center + radius, center);
    ctx.moveTo(center, center - radius);
    ctx.lineTo(center, center + radius);
    ctx.stroke();
    ctx.fillText('N 180°', center, 19);
    ctx.fillText('S 0°', center, size - 10);
    ctx.fillText('E', 15, center + 4);
    ctx.fillText('W', size - 15, center + 4);

    const coordinates = points.map(({ az, alt }) => {
      const theta = az * Math.PI / 180;
      const distance = radius * (90 - alt) / 90;
      return {
        // STUI plots 270° − azimuth, with east on the left.
        x: center - distance * Math.sin(theta),
        y: center + distance * Math.cos(theta),
      };
    });
    ctx.beginPath();
    coordinates.forEach(({ x, y }, index) => {
      if (index === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    });
    ctx.strokeStyle = theme.palette.text.disabled;
    ctx.stroke();

    coordinates.forEach(({ x, y }, index) => {
      const state = states[index + 1];
      ctx.beginPath();
      if (state === 'failed' || state === 'skipped') {
        ctx.strokeStyle = state === 'failed' ? theme.palette.error.main : theme.palette.text.disabled;
        ctx.moveTo(x - 4, y - 4);
        ctx.lineTo(x + 4, y + 4);
        ctx.moveTo(x + 4, y - 4);
        ctx.lineTo(x - 4, y + 4);
        ctx.stroke();
      } else if (state) {
        const marker = state === 'measuring' ? 7 : 5;
        ctx.fillStyle = state === 'measuring' ? theme.palette.info.main : theme.palette.success.main;
        for (let vertex = 0; vertex < 10; vertex += 1) {
          const angle = vertex * Math.PI / 5 - Math.PI / 2;
          const r = vertex % 2 === 0 ? marker : marker * 0.45;
          ctx.lineTo(x + r * Math.cos(angle), y + r * Math.sin(angle));
        }
        ctx.closePath();
        ctx.fill();
      } else {
        ctx.strokeStyle = theme.palette.text.secondary;
        ctx.arc(x, y, 2, 0, Math.PI * 2);
        ctx.stroke();
      }
    });
  }, [points, states, theme]);

  return (
    <Stack component='figure' alignItems='center' spacing={0.5} sx={{ m: 0 }}>
      <Box
        component='canvas'
        ref={canvas}
        role='img'
        aria-label='Azimuth and altitude grid. North is at the top and zenith is at the center.'
        sx={{ width: '100%', maxWidth: size, aspectRatio: '1' }}
      />
      <Stack component='figcaption' direction='row' spacing={2}>
        <Typography variant='caption' color='info.main'>★ Measuring</Typography>
        <Typography variant='caption' color='success.main'>★ Measured</Typography>
        <Typography variant='caption' color='error.main'>× Failed</Typography>
        <Typography variant='caption' color='text.secondary'>× Skipped</Typography>
      </Stack>
    </Stack>
  );
}
