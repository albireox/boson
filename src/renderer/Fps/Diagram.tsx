/*
 *  @Author: José Sánchez-Gallego (gallegoj@uw.edu)
 *  @Date: 2026-12-24
 *  @Filename: Diagram.tsx
 *  @License: BSD 3-clause (http://www.opensource.org/licenses/BSD-3-Clause)
 */

import { Box } from '@mui/material';
import { alpha, type CSSObject, type Theme } from '@mui/material/styles';
import React from 'react';
import { ResetZoomButton } from 'renderer/components';
import { useNow, usePanZoom } from 'renderer/hooks';
import { FULL_VIEW, showPoint } from 'renderer/panZoom';
import type { Camera } from './cameras';
import type { Fvc } from './fvc';
import type { Gfa } from './gfas';
import { type Item, parseItemKey, toItemKey } from './items';
import {
  getArms,
  getPoint,
  getSextantAngle,
  type Layout,
  type PositionerLayout,
  SEXTANTS,
} from './layout';
import { type Animation, getExpectedAngles } from './motion';
import {
  type Positioner,
  POSITIONER_STATES,
  type PositionerState,
} from './positioners';
import { getToneColor, getToneStyle } from 'renderer/components/ToneSwatch';
import { isProblem, type Tone } from 'renderer/components/tones';
import { getViewBox, LIMITS } from './view';

/** Half of the size of the diagram, in mm. */
const LIMIT = 372;
const GFA_DISTANCE = 314;
const GFA_SIZE = { width: 116, height: 56 };
/**
 * It is not in the focal plane, so it is in a corner, outside the wok. The button to reset
 * the zoom is in the other one at the right.
 */
const FVC_POSITION = { x: 311, y: -341 };
/** Radii of the rings with the power of each sextant. */
const ROBOTS_RING = 356;
const CAN_RING = 366;

const TONES: Tone[] = [
  'success',
  'info',
  'reading',
  'warning',
  'error',
  'off',
  'unknown',
];

/** In SVG y increases downwards. */
function toSvg({ x, y }: { x: number; y: number }) {
  return `${x.toFixed(2)} ${(-y).toFixed(2)}`;
}

interface RobotProps {
  layout: PositionerLayout;
  state: PositionerState;
  alpha?: number;
  beta?: number;
}

/** A positioner. There are 500, so it is only rendered again if it has changed. */
const Robot = React.memo(function Robot(props: RobotProps) {
  const { layout, state, alpha, beta } = props;
  const arms =
    alpha !== undefined && beta !== undefined
      ? getArms(layout, alpha, beta)
      : null;

  return (
    <g
      data-item={toItemKey({ kind: 'positioner', id: layout.id })}
      className={`tone-${POSITIONER_STATES[state].tone}`}
    >
      {arms ? (
        <>
          <path
            className='alpha'
            d={`M${toSvg(layout)}L${toSvg(arms.elbow)}`}
          />
          <circle className='axis' cx={layout.x} cy={-layout.y} r={1.6} />
          {/* A wide line under other narrower is an arm with a border. */}
          <path
            className='beta-border'
            d={`M${toSvg(arms.elbow)}L${toSvg(arms.tip)}`}
          />
          <path
            className='beta-base'
            d={`M${toSvg(arms.elbow)}L${toSvg(arms.tip)}`}
          />
          <path
            className='beta'
            d={`M${toSvg(arms.elbow)}L${toSvg(arms.tip)}`}
          />
        </>
      ) : (
        <circle className='shape' cx={layout.x} cy={-layout.y} r={7} />
      )}
    </g>
  );
});

/** How often the robots are drawn while they move, in milliseconds. */
const FRAME_INTERVAL = 100;

interface RobotsProps {
  layout: Layout;
  positioners: ReadonlyMap<number, Positioner>;
  /** The current trajectory. Without it the robots that move only flash. */
  animation: Animation | null;
  /** If it is not null, the rest of the positioners are dimmed. */
  highlighted: ReadonlySet<number> | null;
}

/** All the positioners. While they move only this is rendered in each frame. */
function Robots(props: RobotsProps) {
  const { layout, positioners, animation, highlighted } = props;
  const isRunning = animation !== null && animation.end === undefined;
  const now = useNow(isRunning ? FRAME_INTERVAL : null);

  return (
    <g className={animation ? 'robots' : 'robots flashing'}>
      {layout.positioners.map((item) => {
        const positioner = positioners.get(item.id);
        const angles = getExpectedAngles(animation, item.id, now) ?? positioner;
        const isDimmed = highlighted !== null && !highlighted.has(item.id);
        return (
          <g key={item.id} className={isDimmed ? 'dimmed' : undefined}>
            <Robot
              layout={item}
              state={positioner?.state ?? 'unknown'}
              alpha={angles?.alpha}
              beta={angles?.beta}
            />
          </g>
        );
      })}
    </g>
  );
}

/** An arc centred in a sextant. */
function getArc(sextant: number, radius: number) {
  const angle = getSextantAngle(sextant);
  const origin = { x: 0, y: 0 };
  const start = getPoint(origin, radius, angle + 28);
  const end = getPoint(origin, radius, angle - 28);
  return `M${toSvg(start)}A${radius} ${radius} 0 0 1 ${toSvg(end)}`;
}

interface CameraShapeProps {
  camera: Camera;
  item: Item;
  title: string;
  x: number;
  y: number;
  /** Of its longest side, in degrees. */
  rotation?: number;
  /** How much the text moves to the right for each mm down, to follow the rotation. */
  slope?: number;
}

function CameraShape(props: CameraShapeProps) {
  const { camera, item, title, x, y, rotation = 0, slope = 0 } = props;
  const { width, height } = GFA_SIZE;
  const getTextX = (dy: number) => x + dy * slope;
  const isTooHot = isProblem(camera.tone) && camera.tone === camera.baseTone;

  return (
    <g data-item={toItemKey(item)} className={`camera tone-${camera.tone}`}>
      <rect
        className='shape'
        x={-width / 2}
        y={-height / 2}
        width={width}
        height={height}
        rx={5}
        transform={`translate(${x} ${-y}) rotate(${rotation})`}
      />
      <text x={getTextX(-10)} y={-y - 6} className='title'>
        {title}
      </text>
      <text
        x={getTextX(8)}
        y={-y + 12}
        // Only if it is the temperature that is too high.
        className={isTooHot ? 'value' : undefined}
      >
        {camera.summary}
      </text>
    </g>
  );
}

function GfaShape({ gfa }: { gfa: Gfa }) {
  const angle = getSextantAngle(gfa.id);
  const { x, y } = getPoint({ x: 0, y: 0 }, GFA_DISTANCE, angle);
  // Follows the inclination of the camera, so that both lines are inside it.
  const isLevel = Math.abs(angle) === 90;
  return (
    <CameraShape
      camera={gfa}
      item={{ kind: 'gfa', id: gfa.id }}
      title={`GFA${gfa.id}`}
      x={x}
      y={y}
      rotation={90 - angle}
      slope={isLevel ? 0 : Math.tan((angle * Math.PI) / 180)}
    />
  );
}

function getStyles(theme: Theme): CSSObject {
  return {
    display: 'block',
    width: '100%',
    height: '100%',
    userSelect: 'none',
    touchAction: 'none',
    '& .wok': {
      fill: theme.palette.background.paper,
      stroke: theme.palette.divider,
    },
    '& .cell': { fill: 'transparent' },
    '& .fiducial': {
      fill: 'none',
      stroke: theme.palette.text.disabled,
      strokeWidth: 0.8,
    },
    '& .fiducial-dot': { fill: theme.palette.text.disabled },
    '& .ring': { fill: 'none' },
    '& .alpha': {
      stroke: theme.palette.text.secondary,
      strokeWidth: 1.6,
      strokeLinecap: 'round',
    },
    '& .axis': { fill: theme.palette.text.secondary },
    '& .beta-border, & .beta-base, & .beta': { strokeLinecap: 'round' },
    '& .beta-border': { strokeWidth: 4 },
    '& .beta-base': {
      strokeWidth: 2.8,
      stroke: theme.palette.background.paper,
    },
    '& .beta': { strokeWidth: 2.8 },
    '& .shape': { strokeWidth: 1.2 },
    '& text': {
      fill: theme.palette.text.primary,
      stroke: 'none',
      fontFamily: theme.typography.fontFamilyMono,
      fontSize: 13,
      textAnchor: 'middle',
    },
    '& .title': {
      fontFamily: theme.typography.fontFamily,
      fontSize: 14,
      fontWeight: 600,
    },
    '& .selection': {
      fill: 'none',
      stroke: theme.palette.text.primary,
      strokeWidth: 2.5,
      pointerEvents: 'none',
    },
    '& .dimmed': { opacity: 0.2 },
    // In steps, since smoothly it would draw the 500 robots 60 times per second.
    '@keyframes fps-moving': { '50%': { opacity: 0.35 } },
    '& .flashing .tone-info': {
      animation: 'fps-moving 1.4s steps(4) infinite',
      '@media (prefers-reduced-motion: reduce)': { animation: 'none' },
    },
    '&:not(.dragging) .robots > g': { cursor: 'pointer' },
    '& .robots > g:hover .beta-border': {
      stroke: theme.palette.text.primary,
    },
    ...Object.fromEntries(
      TONES.map((tone) => {
        const { fill, ...line } = getToneStyle(theme, tone);
        const color = getToneColor(theme, tone);
        return [
          `& .tone-${tone}`,
          {
            '& .shape': { fill, ...line },
            '& .beta-border': { stroke: color },
            // They are big, and need a lighter background to read the text.
            ...(isProblem(tone) && {
              '&.camera .shape': { fill: alpha(color, 0.22), strokeWidth: 2.5 },
              '& .value': { fill: color, fontWeight: 700 },
            }),
            '& .beta': { stroke: fill },
            '&.ring': {
              stroke: color,
              strokeDasharray: line.strokeDasharray,
              opacity: tone === 'off' ? 0.5 : 1,
            },
          },
        ];
      })
    ),
  };
}

interface ShapesProps extends RobotsProps {
  gfas: readonly Gfa[];
  fvc: Fvc;
  /** Whether the robots and the CAN modules of each sextant have power. */
  robotPower: readonly Tone[];
  canPower: readonly Tone[];
  selected?: number;
}

/** Everything in the diagram. The coordinates are those of the wok, in mm. */
function Shapes(props: ShapesProps) {
  const { layout, positioners, animation, highlighted, selected } = props;
  const { gfas, fvc, robotPower, canPower } = props;

  const selectedLayout = layout.positioners.find(({ id }) => id === selected);

  return (
    <>
      <circle className='wok' r={ROBOTS_RING - 8} />

      {SEXTANTS.map((sextant) => (
        <g
          key={sextant}
          data-item={toItemKey({ kind: 'sextant', id: sextant })}
        >
          <path
            className={`ring tone-${robotPower[sextant - 1]}`}
            strokeWidth={7}
            d={getArc(sextant, ROBOTS_RING)}
          />
          <path
            className={`ring tone-${canPower[sextant - 1]}`}
            strokeWidth={4}
            d={getArc(sextant, CAN_RING)}
          />
        </g>
      ))}

      {gfas.map((gfa) => (
        <GfaShape key={gfa.id} gfa={gfa} />
      ))}
      <CameraShape
        camera={fvc}
        item={{ kind: 'fvc', id: 'fvc' }}
        title='FVC'
        {...FVC_POSITION}
      />

      {/* The space around each positioner, under the arms of the others. */}
      <g>
        {layout.positioners.map(({ id, x, y }) => (
          <circle
            key={id}
            className='cell'
            data-item={toItemKey({ kind: 'positioner', id })}
            cx={x}
            cy={-y}
            r={11}
          />
        ))}
      </g>

      {layout.fiducials.map(({ id, x, y }) => (
        <g key={id} data-item={toItemKey({ kind: 'fiducial', id })}>
          <circle className='cell' cx={x} cy={-y} r={6} />
          <circle className='fiducial' cx={x} cy={-y} r={3} />
          <circle className='fiducial-dot' cx={x} cy={-y} r={1} />
        </g>
      ))}

      <Robots
        layout={layout}
        positioners={positioners}
        animation={animation}
        highlighted={highlighted}
      />

      {selectedLayout && (
        <circle
          className='selection'
          cx={selectedLayout.x}
          cy={-selectedLayout.y}
          r={25}
        />
      )}
    </>
  );
}

export interface DiagramProps extends ShapesProps {
  onHover: (item: Item | null, element: Element | null) => void;
  onSelect: (id: number | undefined) => void;
}

function getItem(element: Element | null) {
  return parseItemKey(element?.getAttribute('data-item') ?? undefined);
}

function getElement(event: React.SyntheticEvent) {
  return (event.target as Element).closest('[data-item]');
}

/** The FPS as seen from above. Use the wheel to zoom, and drag to move it. */
export default function Diagram(props: DiagramProps) {
  const { onHover, onSelect } = props;
  const { layout, positioners, animation, highlighted, selected } = props;
  const { gfas, fvc, robotPower, canPower } = props;

  const hovered = React.useRef<Element | null>(null);
  const pointer = React.useRef('');
  const setHovered = (element: Element | null) => {
    if (element === hovered.current) return;
    hovered.current = element;
    onHover(getItem(element), element);
  };

  // Hides the details until the pointer moves again, since the items move.
  const [view, setView] = React.useState(FULL_VIEW);
  const { ref, isZoomed, isDragging, cursor, handlers } = usePanZoom({
    view,
    setView,
    limits: LIMITS,
    onChange: () => setHovered(null),
  });

  // The one that the user has searched may be out of the view.
  const [lastSelected, setLastSelected] = React.useState(selected);
  if (selected !== lastSelected) {
    setLastSelected(selected);
    const item = layout.positioners.find(({ id }) => id === selected);
    if (item) {
      const point = { x: item.x / (2 * LIMIT), y: -item.y / (2 * LIMIT) };
      setView((current) => showPoint(current, point, LIMITS));
    }
  }

  const handlePointerMove = (event: React.PointerEvent<Element>) => {
    // `isDragging` may not be updated yet.
    const hasMoved = handlers.onPointerMove(event);
    // The browser also sends events if what is under the pointer has moved.
    const position = `${event.clientX} ${event.clientY}`;
    if (position === pointer.current) return;
    pointer.current = position;
    if (!hasMoved) setHovered(getElement(event));
  };

  // They do not change with the zoom, and there are more than 1000.
  const shapes = React.useMemo(
    () => (
      <Shapes
        layout={layout}
        positioners={positioners}
        animation={animation}
        gfas={gfas}
        fvc={fvc}
        robotPower={robotPower}
        canPower={canPower}
        highlighted={highlighted}
        selected={selected}
      />
    ),
    [
      layout,
      positioners,
      animation,
      gfas,
      fvc,
      robotPower,
      canPower,
      highlighted,
      selected,
    ]
  );
  return (
    <>
      <Box
        component='svg'
        ref={ref}
        role='img'
        aria-label='Diagram of the FPS'
        viewBox={getViewBox(view, LIMIT)}
        {...handlers}
        onPointerMove={handlePointerMove}
        onPointerLeave={() => {
          handlers.onPointerLeave();
          pointer.current = '';
          setHovered(null);
        }}
        onClick={(event) => {
          const item = getItem(getElement(event));
          onSelect(item?.kind === 'positioner' ? item.id : undefined);
        }}
        style={{ cursor }}
        className={isDragging ? 'dragging' : undefined}
        sx={getStyles}
      >
        {shapes}
      </Box>
      {isZoomed && <ResetZoomButton onClick={() => setView(FULL_VIEW)} />}
    </>
  );
}
