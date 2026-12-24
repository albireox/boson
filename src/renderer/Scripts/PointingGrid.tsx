import { Box } from '@mui/material';
import { useEffect, useRef } from 'react';
import type { GridPoint, StarState } from './pointing';

const width = 500;
const height = 456;
const centerX = 256;
const centerY = 232;
const radius = 192;
const labels = ['0', '45', 'E 90', '135', 'N 180', '-135', '-90', '-45'];

// STUI measures azimuth from south toward east, with east on the left.
function project(az: number, distance: number) {
  const angle = az * Math.PI / 180;
  return {
    x: centerX - distance * Math.sin(angle),
    y: centerY + distance * Math.cos(angle),
  };
}

export default function PointingGrid({
  points,
  states,
}: {
  points: GridPoint[];
  states: Partial<Record<number, StarState>>;
}) {
  const canvas = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const drawing = canvas.current;
    const ctx = drawing?.getContext('2d');
    if (!drawing || !ctx) return;
    const scale = Math.max(2, window.devicePixelRatio);
    drawing.width = width * scale;
    drawing.height = height * scale;
    ctx.scale(scale, scale);
    ctx.strokeStyle = '#b0b0b0';
    ctx.fillStyle = '#111';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = '14px Roboto, sans-serif';
    ctx.lineWidth = 0.8;

    for (let ring = 1; ring < 6; ring += 1) {
      ctx.beginPath();
      ctx.arc(centerX, centerY, radius * ring / 6, 0, Math.PI * 2);
      ctx.stroke();
    }
    labels.forEach((label, index) => {
      const edge = project(index * 45, radius);
      const caption = project(index * 45, radius + 20);
      ctx.beginPath();
      ctx.moveTo(centerX, centerY);
      ctx.lineTo(edge.x, edge.y);
      ctx.stroke();
      ctx.fillText(label, caption.x, caption.y);
    });
    ctx.beginPath();
    ctx.arc(centerX, centerY, radius, 0, Math.PI * 2);
    ctx.strokeStyle = '#111';
    ctx.lineWidth = 1;
    ctx.stroke();

    const coordinates = points.map(({ az, alt }) => project(az, radius * (90 - alt) / 90));
    ctx.beginPath();
    coordinates.forEach(({ x, y }, index) => {
      if (index === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    });
    ctx.strokeStyle = '#808080';
    ctx.lineWidth = 0.5;
    ctx.stroke();

    ctx.lineWidth = 1;
    coordinates.forEach(({ x, y }, index) => {
      const state = states[index + 1];
      ctx.beginPath();
      if (state === 'failed') {
        ctx.strokeStyle = 'red';
        ctx.moveTo(x - 4, y - 4);
        ctx.lineTo(x + 4, y + 4);
        ctx.moveTo(x + 4, y - 4);
        ctx.lineTo(x - 4, y + 4);
        ctx.stroke();
      } else if (state === 'measuring' || state === 'measured') {
        const marker = state === 'measuring' ? 7 : 5;
        ctx.fillStyle = state === 'measuring' ? 'blue' : 'green';
        for (let vertex = 0; vertex < 10; vertex += 1) {
          const angle = vertex * Math.PI / 5 - Math.PI / 2;
          const r = vertex % 2 === 0 ? marker : marker * 0.45;
          ctx.lineTo(x + r * Math.cos(angle), y + r * Math.sin(angle));
        }
        ctx.closePath();
        ctx.fill();
      } else {
        ctx.strokeStyle = 'black';
        ctx.arc(x, y, 2, 0, Math.PI * 2);
        ctx.stroke();
      }
    });
  }, [points, states]);

  return (
    <Box
      component='canvas'
      ref={canvas}
      role='img'
      aria-label='Azimuth and altitude grid. North 180 at top, east 90 at left, zenith at center.'
      sx={{
        alignSelf: 'center',
        flexShrink: 0,
        width: 'min(100%, max(350px, calc((100vh - 480px) * 1.0965)))',
        height: 'auto',
        aspectRatio: `${width} / ${height}`,
        bgcolor: 'white',
      }}
    />
  );
}
