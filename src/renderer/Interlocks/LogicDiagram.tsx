/*
 *  @Author: José Sánchez-Gallego (gallegoj@uw.edu)
 *  @Date: 2026-12-24
 *  @Filename: LogicDiagram.tsx
 *  @License: BSD 3-clause (http://www.opensource.org/licenses/BSD-3-Clause)
 */

import { Box } from '@mui/material';
import type { CSSObject, Theme } from '@mui/material/styles';
import React from 'react';
import {
  GATE_WIDTH,
  type GateNode,
  getBlockingWires,
  getDescription,
  getLogicLayout,
  INPUT_WIDTH,
  type Interlocks,
  RESULTS,
  ROW_HEIGHT,
  type State,
} from 'renderer/plc';

const GATE_HEIGHT = 32;
/** The number of characters that fit in an input. */
const MAX_LENGTH = 44;

const STATES = new Map<State, string>([
  [true, 'on'],
  [false, 'off'],
  [undefined, 'unknown'],
]);

function getStyles(theme: Theme): CSSObject {
  const { text, success, error, divider, background } = theme.palette;
  return {
    display: 'block',
    flexShrink: 0,
    userSelect: 'none',
    '& .wire': { fill: 'none', strokeWidth: 1.5 },
    '& .wire.on': { stroke: success.main },
    '& .wire.off': { stroke: text.disabled },
    '& .wire.unknown': { stroke: text.disabled, strokeDasharray: '4 3' },
    '& .wire.blocking': { stroke: error.main, strokeWidth: 2.5 },
    '& .bubble': { fill: background.paper },
    '& .gate': { fill: background.default, strokeWidth: 1.5 },
    '& .gate.on': { stroke: success.main },
    '& .gate.off, & .gate.unknown': { stroke: text.secondary },
    '& .gate.blocking': { stroke: error.main, strokeWidth: 2.5 },
    '& .gate-name': {
      fill: text.secondary,
      fontFamily: theme.typography.fontFamilyMono,
      fontSize: 9.5,
      textAnchor: 'middle',
      dominantBaseline: 'central',
    },
    '& .box': { fill: background.paper, stroke: divider },
    '& .input.blocking .box': { stroke: error.main, strokeWidth: 1.5 },
    '& .name': {
      fill: text.primary,
      fontFamily: theme.typography.fontFamilyMono,
      fontSize: 12,
    },
    '& .description': {
      fill: text.secondary,
      fontFamily: theme.typography.fontFamily,
      fontSize: 11,
    },
    '& .dot': { strokeWidth: 1.5 },
    '& .on > .dot': { fill: success.main, stroke: success.main },
    '& .off > .dot': { fill: 'none', stroke: text.secondary },
    '& .unknown > .dot': {
      fill: 'none',
      stroke: text.disabled,
      strokeDasharray: '2.5 2',
    },
    '& .blocking > .dot': { stroke: error.main },
    '& .on.blocking > .dot': { fill: error.main },
    '& .chevron': { fill: 'none', stroke: text.secondary, strokeWidth: 1.5 },
    '& .link': { cursor: 'pointer', outline: 'none' },
    '& .link:hover .box, & .link:focus-visible .box': {
      fill: theme.palette.action.hover,
    },
  };
}

/** The usual symbols of the AND and OR gates. */
function getGatePath({ type, x, y }: GateNode) {
  const top = y - GATE_HEIGHT / 2;
  const bottom = y + GATE_HEIGHT / 2;
  const right = x + GATE_WIDTH;
  if (type === 'and') {
    const radius = GATE_HEIGHT / 2;
    const straight = right - radius;
    return `M${x} ${top}H${straight}A${radius} ${radius} 0 0 1 ${straight} ${bottom}H${x}Z`;
  }
  const middle = x + GATE_WIDTH * 0.45;
  return `M${x} ${top}H${x + 6}Q${middle + 10} ${top} ${right} ${y}Q${middle + 10} ${bottom} ${x + 6} ${bottom}H${x}Q${x + 9} ${y} ${x} ${top}Z`;
}

function truncate(text: string) {
  return text.length > MAX_LENGTH
    ? `${text.slice(0, MAX_LENGTH - 1).trimEnd()}…`
    : text;
}

interface InputProps {
  name: string;
  state: State;
  isBlocking: boolean;
  y: number;
  onOpen: (name: string) => void;
}

/** A bit, or a result with a logic of its own, which can be opened. */
function Input({ name, state, isBlocking, y, onOpen }: InputProps) {
  const description = getDescription(name);
  const hasLogic = RESULTS.has(name);
  const text = {
    on: 'true',
    off: 'false',
    unknown: 'unknown',
  }[STATES.get(state) as 'on' | 'off' | 'unknown'];
  const className = [
    'input',
    STATES.get(state),
    isBlocking && 'blocking',
    hasLogic && 'link',
  ]
    .filter(Boolean)
    .join(' ');

  return (
    <g
      className={className}
      aria-label={`${name}: ${text}`}
      {...(hasLogic && {
        role: 'button',
        tabIndex: 0,
        onClick: () => onOpen(name),
        onKeyDown: (event: React.KeyboardEvent) => {
          if (event.key === 'Enter') onOpen(name);
        },
      })}
    >
      <title>{`${name}: ${text}${description && `\n${description}`}`}</title>
      <rect
        className='box'
        x={1}
        y={y - ROW_HEIGHT / 2 + 2}
        width={INPUT_WIDTH - 1}
        height={ROW_HEIGHT - 4}
        rx={5}
      />
      <circle className='dot' cx={15} cy={y} r={4.5} />
      <text className='name' x={30} y={description ? y - 3 : y + 4}>
        {name}
      </text>
      <text className='description' x={30} y={y + 11.5}>
        {truncate(description)}
      </text>
      {hasLogic && (
        <path
          className='chevron'
          d={`M${INPUT_WIDTH - 14} ${y - 4}l4 4l-4 4`}
        />
      )}
    </g>
  );
}

interface LogicDiagramProps {
  /** The result to show. */
  name: string;
  interlocks: Interlocks;
  onOpen: (name: string) => void;
}

/**
 * The logic of a result. What prevents it from being true is in red, and the wires that end
 * in a circle are inverted.
 */
export default function LogicDiagram(props: LogicDiagramProps) {
  const { name, interlocks, onOpen } = props;
  const logic = RESULTS.get(name)?.logic ?? name;
  const layout = React.useMemo(() => getLogicLayout(logic), [logic]);
  const { inputs, gates, wires, width, height, output } = layout;
  // If it is not known nothing prevents it yet.
  const isKnown = interlocks.evaluate(logic) !== undefined;
  const blocking = getBlockingWires(layout, interlocks).map(
    (isBlocking) => isBlocking && isKnown
  );

  const getClassName = (type: string, state: State, isBlocking: boolean) =>
    `${type} ${STATES.get(state)}${isBlocking ? ' blocking' : ''}`;
  // The inputs are in the same order as their wires.
  const inputWires = wires
    .map((wire, index) => ({ ...wire, isBlocking: blocking[index] }))
    .filter((wire) => typeof wire.logic === 'string')
    .toSorted((a, b) => a.y - b.y);
  const isGateBlocking = (gate: GateNode) =>
    wires.some((wire, index) => wire.logic === gate.logic && blocking[index]);

  return (
    <Box
      component='svg'
      role='group'
      aria-label={`Logic of ${name}`}
      width={width}
      height={height}
      viewBox={`0 0 ${width} ${height}`}
      sx={getStyles}
    >
      {gates.map((gate) => {
        const state = interlocks.evaluate(gate.logic);
        const isBlocking = isGateBlocking(gate);
        return (
          <React.Fragment key={`${gate.x} ${gate.y}`}>
            <path
              className={getClassName('gate', state, isBlocking)}
              d={`M${gate.x} ${gate.top}V${gate.bottom}`}
            />
            <path
              className={getClassName('gate', state, isBlocking)}
              d={getGatePath(gate)}
            />
            <text
              className='gate-name'
              x={gate.x + GATE_WIDTH * 0.45}
              y={gate.y}
            >
              {gate.type.toUpperCase()}
            </text>
          </React.Fragment>
        );
      })}
      {wires.map((wire, index) => {
        const state = interlocks.evaluate(wire.logic);
        const className = getClassName('wire', state, blocking[index]);
        const end = wire.isNegated ? wire.x2 - 8 : wire.x2;
        return (
          <React.Fragment key={`${wire.x1} ${wire.y}`}>
            <path className={className} d={`M${wire.x1} ${wire.y}H${end}`} />
            {wire.isNegated && (
              <circle
                className={`${className} bubble`}
                cx={wire.x2 - 4}
                cy={wire.y}
                r={4}
              />
            )}
          </React.Fragment>
        );
      })}
      {inputs.map((input, index) => (
        <Input
          key={input.y}
          name={input.name}
          state={interlocks.getState(input.name)}
          isBlocking={inputWires[index].isBlocking}
          y={input.y}
          onOpen={onOpen}
        />
      ))}
      <g
        className={getClassName(
          'output',
          interlocks.evaluate(logic),
          blocking[blocking.length - 1]
        )}
      >
        <circle className='dot' cx={output.x + 7} cy={output.y} r={6} />
      </g>
    </Box>
  );
}
