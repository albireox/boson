/*
 *  @Author: José Sánchez-Gallego (gallegoj@uw.edu)
 *  @Date: 2026-12-24
 *  @Filename: evaluate.test.ts
 *  @License: BSD 3-clause (http://www.opensource.org/licenses/BSD-3-Clause)
 */

import type { Keyword } from 'renderer/api';
import { describe, expect, it } from 'vite-plus/test';
import { Interlocks, readBits } from './evaluate';
import { BITS, getInputs, NAMES, RESULTS } from './logic';

const keyword = (name: string, value: unknown): Keyword => ({
  id: 1,
  date: 1000,
  name,
  values: [value],
  commander: null,
  code: 'i',
});

/** All the bits that allow moving the telescope, except some of them. */
function getBits(changes: Record<string, boolean | undefined> = {}) {
  const off =
    /^(ff_man_cont_enable|spec_autofill_on|wind_.*_fault|bldg_on_.*|leaf_\d_open_stat|.*byp.*|audio_.*|.*_brake_en_stat|clamp_en_stat)$/;
  const bits = new Map([...BITS.keys()].map((name) => [name, !off.test(name)]));
  for (const [name, value] of Object.entries(changes)) {
    if (value === undefined) bits.delete(name);
    else bits.set(name, value);
  }
  return bits;
}

const getNames = (interlocks: Interlocks, name: string, desired?: boolean) =>
  interlocks
    .getCauses(name, desired)
    .map((cause) => cause.name)
    .sort();

describe('logic', () => {
  it('only uses names that exist', () => {
    const names = new Set(NAMES);
    for (const { logic } of RESULTS.values()) {
      expect(getInputs(logic).filter((name) => !names.has(name))).toEqual([]);
    }
  });

  it('does not have two bits in the same place', () => {
    const places = [...BITS.values()].map((bit) => `${bit.keyword} ${bit.bit}`);
    expect(new Set(places).size).toBe(places.length);
  });
});

describe('readBits', () => {
  it('reads real values', () => {
    // From the hub at APO, with the petals closed and the flat field lamps on.
    const bits = readBits({
      'mcp.ab_I1_L13': keyword('mcp.ab_I1_L13', '0xaaaa000f'),
      'mcp.ab_O1_L14': keyword('mcp.ab_O1_L14', '0x00000046'),
    });
    expect(bits.get('ff_1_stat')).toBe(true);
    expect(bits.get('ff_4_stat')).toBe(true);
    expect(bits.get('ne_1_stat')).toBe(false);
    expect(bits.get('leaf_1_closed_stat')).toBe(true);
    expect(bits.get('leaf_8_open_stat')).toBe(false);
    expect(bits.get('leaf_8_closed_stat')).toBe(true);
    expect(bits.get('ff_lamps_on_pmt')).toBe(true);
    expect(bits.get('tcc_stop')).toBeUndefined();

    const interlocks = new Interlocks(bits);
    expect(interlocks.getState('flat_field_scr_clsd')).toBe(true);
    expect(interlocks.getState('azimuth')).toBeUndefined();
  });

  it('ignores the values that are not valid or not current', () => {
    const name = 'mcp.ab_I6_L0';
    expect(readBits({ [name]: keyword(name, 'abc') }).size).toBe(0);
    expect(readBits({ [name]: undefined }).size).toBe(0);
    expect(readBits({ [name]: keyword(name, '0x1') }, () => false).size).toBe(
      0
    );
  });
});

describe('Interlocks', () => {
  it('allows moving the telescope', () => {
    const interlocks = new Interlocks(getBits());
    for (const name of [
      'azimuth',
      'altitude',
      'rotator',
      'ff_screen_open_ok',
    ]) {
      expect(interlocks.getState(name)).toBe(true);
      expect(interlocks.getCauses(name)).toEqual([]);
    }
  });

  it('finds a stop button', () => {
    const interlocks = new Interlocks(getBits({ n_rail_stop: false }));
    expect(interlocks.getState('rotator')).toBe(false);
    expect(interlocks.getCauses('rotator')).toEqual([
      {
        name: 'n_rail_stop',
        state: false,
        path: ['rotator', 'stop_buttons_out'],
      },
    ]);
  });

  it('bypasses a stop button', () => {
    const bits = {
      n_rail_stop: false,
      s1_c6_bypass_sw: true,
      e_stop_byp_sw: true,
    };
    expect(new Interlocks(getBits(bits)).getState('rotator')).toBe(true);
  });

  it('finds the causes through what the PLC says', () => {
    const interlocks = new Interlocks(
      getBits({
        az_brake_dis_stat: false,
        az_mtr_cw_perm: false,
        wind_mtr_cw_perm: false,
      })
    );
    expect(getNames(interlocks, 'azimuth')).toEqual(['az_brake_dis_stat']);
  });

  it('stops at what the logic does not explain', () => {
    const interlocks = new Interlocks(getBits({ az_plc_perm: false }));
    expect(getNames(interlocks, 'azimuth')).toEqual(['az_plc_perm']);
  });

  it('follows the inverted inputs', () => {
    const interlocks = new Interlocks(
      getBits({ ff_man_cont_enable: true, az_plc_perm: undefined })
    );
    expect(getNames(interlocks, 'azimuth')).toEqual(['ff_man_cont_enable']);
    expect(
      getNames(new Interlocks(getBits()), 'audio_warning_1', true)
    ).toEqual(['audio_warning_1']);
  });

  it('works with values that are not known', () => {
    const one = new Interlocks(getBits({ rot_slip: undefined }));
    expect(one.getState('rotator')).toBeUndefined();
    expect(one.getCauses('rotator')).toEqual([
      { name: 'rot_slip', state: undefined, path: ['rotator', 'rot_mtr_perm'] },
    ]);
    // It is not allowed in any case.
    const other = new Interlocks(
      getBits({ rot_slip: undefined, cr_stop: false })
    );
    expect(other.getState('rotator')).toBe(false);
    expect(getNames(other, 'rotator')).toEqual(['cr_stop']);
    expect(new Interlocks(new Map()).getState('altitude')).toBeUndefined();
  });

  it('knows when the petals can open', () => {
    const interlocks = new Interlocks(getBits({ alt_position_gt_15_0: false }));
    expect(interlocks.getState('ff_screen_open_ok')).toBe(
      getBits().get('man_ff_scrn_opn_cmd')
    );
    const low = new Interlocks(
      getBits({ alt_position_gt_15_0: false, man_ff_scrn_opn_cmd: false })
    );
    expect(getNames(low, 'ff_screen_open_ok')).toContain(
      'alt_position_gt_15_0'
    );
  });
});
