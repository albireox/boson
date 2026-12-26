/*
 *  @Author: José Sánchez-Gallego (gallegoj@uw.edu)
 *  @Date: 2026-12-25
 *  @Filename: fibres.test.ts
 *  @License: BSD 3-clause (http://www.opensource.org/licenses/BSD-3-Clause)
 */

import { describe, expect, it } from 'vite-plus/test';
import {
  countCartons,
  countFibres,
  type Filter,
  filterFibres,
  formatColumns,
  getTargetType,
  parseConfiguration,
  sortFibres,
} from './fibres';

const HEADER = {
  configuration_id: 26,
  robostrategy_run: 'NA',
  jaeger_version: '2.0.0',
  design_id: 21636,
  field_id: -999,
  epoch: 2460429.5,
  raCen: 213.7042,
  decCen: 53.08333,
  pa: 0,
  is_dithered: 0,
  parent_configuration: -999,
  cloned_from: -999,
};

const DEFAULTS = {
  positionerId: 1,
  holeId: 'R1C1',
  fiberType: 'BOSS',
  assigned: 1,
  on_target: 1,
  disabled: 0,
  valid: 1,
  decollided: 0,
  too: 0,
  xwok: 1,
  ywok: 2,
  racat: 213,
  deccat: 53,
  ra: 213.1,
  dec: 53.1,
  fiberId: 10,
  mag: [-999, 17, 16.5, 16.4, 16.3],
  gaia_g_mag: 16.6,
  h_mag: -999,
  catalogid: 1,
  cadence: 'dark_174x8',
  firstcarton: 'bhm_rm_known_spec',
  program: 'bhm_rm',
  category: 'science',
};

/** The file has columns instead of rows. */
function parse(rows: Record<string, unknown>[], header = {}) {
  const all = rows.map((row) => ({ ...DEFAULTS, ...row }));
  const fibermap = Object.fromEntries(
    Object.keys(DEFAULTS).map((name) => [
      name,
      all.map((row) => row[name as keyof typeof DEFAULTS]),
    ])
  );
  const data = { header: { ...HEADER, ...header }, fibermap };
  // JSON cannot write the large integers either.
  return parseConfiguration(JSON.stringify(data).replace(/"BIG(\d+)"/g, '$1'));
}

const ROWS = [
  {
    positionerId: 16,
    category: 'standard_boss',
    firstcarton: 'ops_std',
    on_target: 0,
    gaia_g_mag: 12,
  },
  { positionerId: 3, catalogid: 'BIG27021597910082937' },
  { positionerId: 3, fiberType: 'APOGEE', assigned: 0, racat: -999 },
  { positionerId: 3, fiberType: 'METROLOGY', assigned: 0 },
  { positionerId: 40, disabled: 1, on_target: 0, gaia_g_mag: -999 },
];

describe('configuration', () => {
  it('reads the header', () => {
    const { id, header } = parse(ROWS);
    expect(id).toBe(26);
    expect(header).toMatchObject({
      design: 21636,
      field: undefined,
      run: undefined,
      positionAngle: 0,
      date: Date.UTC(2024, 3, 29),
      clonedFrom: undefined,
      parent: undefined,
    });
    expect(header.versions[0]).toEqual({ name: 'jaeger', version: '2.0.0' });
    expect(header.versions[1].version).toBe('?');

    const dither = { is_dithered: 1, parent_configuration: 25 };
    expect(parse(ROWS, dither).header.parent).toBe(25);
  });

  it('reads the fibres', () => {
    const { fibres } = parse(ROWS);
    expect(fibres.map(({ positioner }) => positioner)).toEqual([3, 3, 16, 40]);
    expect(fibres.map(({ state }) => state)).toEqual([
      'onTarget',
      'unassigned',
      'offTarget',
      'disabled',
    ]);
    // It does not fit in a number.
    expect(fibres[0]).toMatchObject({
      catalogId: '27021597910082937',
      ra: 213,
      rMag: 16.5,
      hMag: undefined,
    });
    expect(fibres[1].ra).toBe(213.1);
  });

  it('formats all the columns', () => {
    const { fibres } = parse(ROWS);
    const columns = Object.fromEntries(formatColumns(fibres[0]));
    expect(Object.keys(columns)).toEqual(Object.keys(DEFAULTS));
    expect(columns).toMatchObject({
      positionerId: '3',
      catalogid: '27021597910082937',
      mag: '-, 17, 16.5, 16.4, 16.3',
      h_mag: '-',
      on_target: 'T',
      disabled: 'F',
      fiberId: '10',
      too: 'F',
    });
    const [too] = parse([{ too: 1 }]).fibres;
    expect(Object.fromEntries(formatColumns(too)).too).toBe('T');
    expect(Object.fromEntries(formatColumns(fibres[1])).racat).toBe('-');
  });

  it('rejects other files', () => {
    expect(() => parseConfiguration('{}')).toThrow('not valid');
    expect(() => parseConfiguration('null')).toThrow('not valid');
    expect(() => parseConfiguration('<html>')).toThrow();
  });

  it('counts the fibres', () => {
    const { fibres } = parse(ROWS);
    const count = Object.fromEntries(
      countFibres(fibres, 'BOSS').map(({ label, count: n }) => [label, n])
    );
    expect(count).toMatchObject({
      Fibres: 3,
      Assigned: 3,
      Science: 2,
      Standards: 1,
      Skies: 0,
      'On target': 1,
      'Not on target': 1,
      Disabled: 1,
    });
    expect(countCartons(fibres)).toEqual([
      { carton: 'bhm_rm_known_spec', count: 2 },
      { carton: 'ops_std', count: 1 },
    ]);
    expect(getTargetType(fibres[2])).toBe('standard');
  });

  it('filters the fibres', () => {
    const { fibres } = parse(ROWS);
    const filter = (options: Partial<Filter>) =>
      filterFibres(fibres, {
        instrument: 'BOSS',
        text: '',
        carton: null,
        ...options,
      }).map(({ positioner }) => positioner);
    expect(filter({})).toEqual([3, 16, 40]);
    expect(filter({ instrument: 'APOGEE' })).toEqual([3]);
    expect(filter({ carton: 'ops_std' })).toEqual([16]);
    expect(filter({ text: 'P0040' })).toEqual([40]);
    expect(filter({ text: '27021597910082937' })).toEqual([3]);
    expect(filter({ text: 'RM disabled' })).toEqual([40]);
    expect(filter({ text: 'none' })).toEqual([]);
  });

  it('sorts the fibres', () => {
    const fibres = parse(ROWS).fibres.filter((x) => x.instrument === 'BOSS');
    const sort = (isDescending: boolean) =>
      sortFibres(fibres, { column: 'gMag', isDescending }).map(
        ({ positioner }) => positioner
      );
    expect(sort(false)).toEqual([16, 3, 40]);
    // Those without a value are still at the end.
    expect(sort(true)).toEqual([3, 16, 40]);
  });
});
