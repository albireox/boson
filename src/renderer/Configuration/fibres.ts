/*
 *  @Author: José Sánchez-Gallego (gallegoj@uw.edu)
 *  @Date: 2026-12-25
 *  @Filename: fibres.ts
 *  @License: BSD 3-clause (http://www.opensource.org/licenses/BSD-3-Clause)
 */

// The contents of the file of a configuration, which are those of the confSummary. See
// `get_summary_data` in `configuration.py`, in jaeger.

import type { Tone } from 'renderer/components/tones';

export type Instrument = 'BOSS' | 'APOGEE';

export type FibreState =
  | 'onTarget'
  | 'offTarget'
  | 'invalid'
  | 'disabled'
  | 'unassigned';

export const FIBRE_STATES: Record<FibreState, { label: string; tone: Tone }> = {
  onTarget: { label: 'On target', tone: 'success' },
  offTarget: { label: 'Not on target', tone: 'warning' },
  invalid: { label: 'Not valid', tone: 'error' },
  disabled: { label: 'Disabled', tone: 'error' },
  unassigned: { label: 'Not assigned', tone: 'off' },
};

export type TargetType = 'science' | 'standard' | 'sky';

export interface Fibre {
  positioner: number;
  hole: string;
  instrument: Instrument;
  /** In the spectrograph. */
  fibre?: number;
  state: FibreState;
  isAssigned: boolean;
  isDecollided: boolean;
  isToo: boolean;
  /** Position in the wok, in mm. */
  x: number;
  y: number;
  /** In degrees. Those of the target, or where the fibre is if it does not have one. */
  ra?: number;
  dec?: number;
  /** In arcsec. */
  deltaRa?: number;
  deltaDec?: number;
  /** As text, since it is too large for a number. */
  catalogId?: string;
  category?: string;
  carton?: string;
  program?: string;
  cadence?: string;
  /** SDSS r, Gaia G, and 2MASS H. */
  rMag?: number;
  gMag?: number;
  hMag?: number;
  /** All the columns of the file. */
  columns: Record<string, unknown>;
}

export interface Header {
  design?: number;
  field?: number;
  run?: string;
  /** Of the centre of the field, in degrees. */
  ra?: number;
  dec?: number;
  positionAngle?: number;
  /** UNIX time, in milliseconds, for which the coordinates were calculated. */
  date?: number;
  mjd?: number;
  scale?: number;
  clonedFrom?: number;
  /** The configuration that this one is a dither of, and its radius in arcsec. */
  parent?: number;
  ditherRadius?: number;
  versions: { name: string; version: string }[];
}

export interface ConfigurationData {
  id: number;
  header: Header;
  /** Those of BOSS and APOGEE, by positioner. */
  fibres: Fibre[];
}

const VERSIONS = {
  jaeger: 'jaeger_version',
  kaiju: 'kaiju_version',
  coordio: 'coordio_version',
  fps_calibrations: 'fps_calibrations_version',
};

/** What is not known is -999. */
function toNumber(value: unknown) {
  return typeof value === 'number' && value > -998 ? value : undefined;
}

function toText(value: unknown) {
  const text = typeof value === 'string' ? value.trim() : '';
  return text === '' || text === 'NA' ? undefined : text;
}

/**
 * Parses a JSON with the integers of 16 digits or more as strings. The catalogue IDs do not
 * fit in a number, and otherwise they would silently be other ones.
 */
function parseJson(text: string): unknown {
  return JSON.parse(
    text.replace(/(?<=[[,:]\s*)-?\d{16,}(?=\s*[,\]}])/g, '"$&"')
  );
}

function getState(row: Record<string, unknown>): FibreState {
  if (!row.assigned) return 'unassigned';
  if (row.disabled) return 'disabled';
  if (!row.valid) return 'invalid';
  return row.on_target ? 'onTarget' : 'offTarget';
}

function toFibre(row: Record<string, unknown>): Fibre | undefined {
  const { fiberType: instrument } = row;
  const positioner = toNumber(row.positionerId);
  if (instrument !== 'BOSS' && instrument !== 'APOGEE') return undefined;
  if (positioner === undefined) return undefined;

  const { mag } = row;
  const { catalogid } = row;
  const catalogId =
    typeof catalogid === 'number' ? catalogid.toString() : toText(catalogid);
  return {
    positioner,
    hole: toText(row.holeId) ?? '?',
    instrument,
    fibre: toNumber(row.fiberId),
    state: getState(row),
    isAssigned: Boolean(row.assigned),
    isDecollided: Boolean(row.decollided),
    isToo: Boolean(row.too),
    x: toNumber(row.xwok) ?? NaN,
    y: toNumber(row.ywok) ?? NaN,
    ra: toNumber(row.racat) ?? toNumber(row.ra),
    dec: toNumber(row.deccat) ?? toNumber(row.dec),
    deltaRa: toNumber(row.delta_ra),
    deltaDec: toNumber(row.delta_dec),
    catalogId: /^[1-9]\d*$/.test(catalogId ?? '') ? catalogId : undefined,
    category: toText(row.category),
    carton: toText(row.firstcarton),
    program: toText(row.program),
    cadence: toText(row.cadence),
    rMag: Array.isArray(mag) ? toNumber(mag[2]) : undefined,
    gMag: toNumber(row.gaia_g_mag),
    hMag: toNumber(row.h_mag),
    columns: row,
  };
}

/** The columns that are 0 or 1. */
const FLAGS = [
  'assigned',
  'on_target',
  'disabled',
  'valid',
  'decollided',
  'too',
];

/** The file has a value for all of them, so without one it is known that there is none. */
function formatColumn(value: unknown): string {
  if (Array.isArray(value)) return value.map(formatColumn).join(', ');
  if (typeof value === 'string') return toText(value) ?? '-';
  const number = toNumber(value);
  // Without the zeros at the end.
  return number === undefined ? '-' : Number(number.toFixed(6)).toString();
}

/** The name and value of all the columns of the file, in the same order. */
export function formatColumns({ columns }: Fibre) {
  return Object.entries(columns).map(([name, value]) => {
    const isFlag = FLAGS.includes(name) && (value === 0 || value === 1);
    const text = isFlag ? (value === 1 ? 'T' : 'F') : formatColumn(value);
    return [name, text] as const;
  });
}

const JD_UNIX = 2_440_587.5;

/** Reads the file of a configuration. Throws an error if it is not valid. */
export function parseConfiguration(text: string): ConfigurationData {
  const data = parseJson(text) as {
    header?: Record<string, unknown>;
    /** The values of each column. */
    fibermap?: Record<string, unknown[]>;
  } | null;
  const header = data?.header;
  const columns = Object.entries(data?.fibermap ?? {});
  const id = toNumber(header?.configuration_id);
  if (!header || id === undefined || columns.length === 0) {
    throw new Error('The file of the configuration is not valid');
  }

  const length = columns[0][1].length;
  const fibres = Array.from({ length }, (_, index) =>
    toFibre(
      Object.fromEntries(columns.map(([name, values]) => [name, values[index]]))
    )
  ).filter((fibre) => fibre !== undefined);

  const jd = toNumber(header.epoch);
  return {
    id,
    header: {
      design: toNumber(header.design_id),
      field: toNumber(header.field_id),
      run: toText(header.robostrategy_run),
      ra: toNumber(header.raCen),
      dec: toNumber(header.decCen),
      positionAngle: toNumber(header.pa),
      date: jd === undefined ? undefined : (jd - JD_UNIX) * 86_400_000,
      mjd: toNumber(header.MJD),
      scale: toNumber(header.focal_scale),
      clonedFrom: toNumber(header.cloned_from),
      parent: header.is_dithered
        ? toNumber(header.parent_configuration)
        : undefined,
      ditherRadius: header.is_dithered
        ? toNumber(header.dither_radius)
        : undefined,
      versions: Object.entries(VERSIONS).map(([name, key]) => ({
        name,
        version: toText(header[key]) ?? '?',
      })),
    },
    fibres: fibres.sort((a, b) => a.positioner - b.positioner),
  };
}

/** The type of target, from categories such as `standard_boss` or `sky_apogee`. */
export function getTargetType({ category }: Fibre): TargetType {
  if (category?.startsWith('sky')) return 'sky';
  return category?.startsWith('standard') ? 'standard' : 'science';
}

/** How many fibres of an instrument there are of each kind. */
export function countFibres(
  fibres: readonly Fibre[],
  instrument: Instrument
): { label: string; count: number; isProblem?: boolean }[] {
  const selected = fibres.filter((fibre) => fibre.instrument === instrument);
  const assigned = selected.filter(({ isAssigned }) => isAssigned);
  const count = (accept: (fibre: Fibre) => boolean) =>
    assigned.filter(accept).length;
  const countState = (state: FibreState) =>
    count((fibre) => fibre.state === state);

  return [
    { label: 'Fibres', count: selected.length },
    { label: 'Assigned', count: assigned.length },
    { label: 'Science', count: count((x) => getTargetType(x) === 'science') },
    {
      label: 'Standards',
      count: count((x) => getTargetType(x) === 'standard'),
    },
    { label: 'Skies', count: count((x) => getTargetType(x) === 'sky') },
    { label: 'ToO', count: count(({ isToo }) => isToo) },
    { label: 'On target', count: countState('onTarget') },
    {
      label: 'Not on target',
      count: countState('offTarget'),
      isProblem: true,
    },
    { label: 'Not valid', count: countState('invalid'), isProblem: true },
    { label: 'Disabled', count: countState('disabled'), isProblem: true },
    { label: 'Decollided', count: count(({ isDecollided }) => isDecollided) },
  ];
}

/** The cartons of the targets, those with more first. */
export function countCartons(fibres: readonly Fibre[]) {
  const counts = new Map<string, number>();
  for (const { isAssigned, carton } of fibres) {
    if (!isAssigned || !carton) continue;
    counts.set(carton, (counts.get(carton) ?? 0) + 1);
  }
  return [...counts]
    .map(([carton, count]) => ({ carton, count }))
    .sort((a, b) => b.count - a.count || a.carton.localeCompare(b.carton));
}

export interface Filter {
  instrument: Instrument;
  text: string;
  carton: string | null;
}

/**
 * The fibres that match all the words in the text, in any of the names. A number, with or
 * without `P`, is a positioner or a catalogue ID.
 */
export function filterFibres(
  fibres: readonly Fibre[],
  { instrument, text, carton }: Filter
) {
  const words = text.toLowerCase().split(/\s+/).filter(Boolean);
  const matches = (fibre: Fibre, word: string) => {
    const number = /^p?0*(\d+)$/.exec(word)?.[1];
    if (number !== undefined) {
      return fibre.positioner === Number(number) || fibre.catalogId === number;
    }
    return [
      fibre.hole,
      fibre.category,
      fibre.carton,
      fibre.program,
      fibre.cadence,
      FIBRE_STATES[fibre.state].label,
    ].some((value) => value?.toLowerCase().includes(word));
  };
  return fibres.filter(
    (fibre) =>
      fibre.instrument === instrument &&
      (carton === null || fibre.carton === carton) &&
      words.every((word) => matches(fibre, word))
  );
}

export type SortColumn =
  | 'positioner'
  | 'fibre'
  | 'state'
  | 'category'
  | 'carton'
  | 'ra'
  | 'dec'
  | 'gMag'
  | 'hMag';

export interface Order {
  column: SortColumn;
  isDescending: boolean;
}

/** Those without a value are always at the end. */
export function sortFibres(
  fibres: readonly Fibre[],
  { column, isDescending }: Order
) {
  const sign = isDescending ? -1 : 1;
  return fibres.toSorted((a, b) => {
    const [x, y] = [a[column], b[column]];
    if (x === undefined || y === undefined) {
      return Number(x === undefined) - Number(y === undefined);
    }
    const order =
      typeof x === 'number' && typeof y === 'number'
        ? x - y
        : String(x).localeCompare(String(y));
    return sign * order || a.positioner - b.positioner;
  });
}
