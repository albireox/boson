/*
 *  @Author: José Sánchez-Gallego (gallegoj@uw.edu)
 *  @Date: 2026-12-26
 *  @Filename: positions.ts
 *  @License: BSD 3-clause (http://www.opensource.org/licenses/BSD-3-Clause)
 */

// The fixed positions of the telescope at APO, and when it can go to them. From the
// `Telescope Controls` script of STUIAdditions.

/** Restarts the axes, which also stops them. It is sent before each movement. */
export const INIT_COMMAND = 'tcc axis init';

/** The azimuth at which the telescope can move in altitude inside the enclosure. */
const STOW_AZIMUTH = 121;
const TOLERANCE = 0.5;
/** To rotate at the zenith the altitude must be within about one arcminute. */
const ZENITH_TOLERANCE = 0.015;

/** Only with values that are current. */
export interface TelescopeState {
  /** Undefined if it is not known. */
  isOpen: boolean | undefined;
  az: number | undefined;
  alt: number | undefined;
  rot: number | undefined;
}

export const POSITION_IDS = [
  'stow',
  'stow60',
  'instrumentChange',
  'all60',
  'zenith',
  'altitude45',
] as const;

export type PositionId = (typeof POSITION_IDS)[number];

interface PositionInfo {
  label: string;
  /** Azimuth, altitude, and rotator. `null` keeps the current one. */
  target: readonly [number | null, number, number | null];
}

const POSITIONS: Record<PositionId, PositionInfo> = {
  stow: { label: 'Stow', target: [STOW_AZIMUTH, 30, 0] },
  stow60: { label: 'Stow at 60°', target: [STOW_AZIMUTH, 60, 0] },
  instrumentChange: {
    label: 'Instrument change',
    target: [STOW_AZIMUTH, 90, 0],
  },
  all60: { label: 'All at 60°', target: [60, 60, 60] },
  zenith: { label: 'Zenith, rotated', target: [70, 90, -30] },
  altitude45: { label: 'Altitude at 45°', target: [null, 45, null] },
};

function isNear(
  value: number | undefined,
  target: number,
  tolerance = TOLERANCE
) {
  return value !== undefined && Math.abs(value - target) <= tolerance;
}

/** Why the telescope cannot go to a position now, if there is a reason. */
function getBlockedReason(id: PositionId, { isOpen, az, alt }: TelescopeState) {
  // If it is not known it may be closed.
  const enclosure =
    isOpen === false
      ? 'The enclosure is closed'
      : 'It is not known if the enclosure is open';

  switch (id) {
    case 'stow':
    case 'stow60':
      return isOpen || isNear(az, STOW_AZIMUTH)
        ? undefined
        : `${enclosure}, and the azimuth is not ${STOW_AZIMUTH}°`;
    case 'instrumentChange':
      return isOpen || isNear(az, STOW_AZIMUTH) || isNear(alt, 90)
        ? undefined
        : `${enclosure}, and neither the azimuth is ${STOW_AZIMUTH}° nor the altitude 90°`;
    case 'all60':
      return isOpen ? undefined : enclosure;
    case 'zenith':
      return isNear(alt, 90, ZENITH_TOLERANCE)
        ? undefined
        : 'The altitude is not 90°';
    case 'altitude45':
      return undefined;
  }
}

export interface Position {
  id: PositionId;
  label: string;
  /** Azimuth, altitude, and rotator, in degrees. */
  coordinates: string;
  /** Missing if the telescope cannot go there now. */
  command?: string;
  blockedReason?: string;
  /** Asked before moving. */
  warnings: string[];
}

export function getPosition(id: PositionId, state: TelescopeState): Position {
  const { label, target } = POSITIONS[id];
  const [az, alt, rot] = [
    target[0] ?? state.az,
    target[1],
    target[2] ?? state.rot,
  ];
  const position: Position = {
    id,
    label,
    coordinates: [target[0] ?? 'az', alt, target[2] ?? 'rot'].join(', '),
    warnings: [],
  };

  const blockedReason = getBlockedReason(id, state);
  if (blockedReason) return { ...position, blockedReason };
  if (az === undefined || rot === undefined) {
    return {
      ...position,
      blockedReason: 'The position of the telescope is not known',
    };
  }

  // STUI does not check it for this one.
  if (id === 'altitude45' && !state.isOpen && !isNear(az, STOW_AZIMUTH)) {
    position.warnings.push(
      state.isOpen === false
        ? 'The enclosure is closed.'
        : 'It is not known if the enclosure is open.'
    );
  }
  const [azText, altText, rotText] = [az, alt, rot].map((value) =>
    value.toFixed(1)
  );
  return {
    ...position,
    command: `tcc track ${azText}, ${altText} mount /rotAngle=${rotText} /rotType=mount`,
  };
}
