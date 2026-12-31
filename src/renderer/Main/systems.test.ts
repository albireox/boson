/*
 *  @Author: José Sánchez-Gallego (gallegoj@uw.edu)
 *  @Date: 2026-12-26
 *  @Filename: systems.test.ts
 *  @License: BSD 3-clause (http://www.opensource.org/licenses/BSD-3-Clause)
 */

import type { Keyword } from 'renderer/api';
import type { Alert } from 'renderer/Alerts/model';
import type { Positioner } from 'renderer/Fps/positioners';
import { describe, expect, it } from 'vite-plus/test';
import {
  getAlerts,
  getApogee,
  getBoss,
  getDisk,
  getEnclosure,
  getFps,
  getGuider,
  getHal,
  getSummary,
  getSystemKeywords,
  getTcc,
  getTelescope,
  getUpdateCommands,
} from './systems';

const NOW = 1_000_000_000;

function toKeywords(values: Record<string, unknown[]>, date = NOW) {
  return Object.fromEntries(
    Object.entries(values).map(([name, items], id) => [
      name,
      { id, date, name, values: items } as unknown as Keyword,
    ])
  );
}

const LIMITS = {
  rms: { warning: 0.5, error: 1 },
  fwhm: { warning: 1.5, error: 2.5 },
};

const getInterlocks = (states: Record<string, boolean>) => ({
  getState: (name: string) => states[name],
});

const toPositioners = (...states: Positioner['state'][]) =>
  new Map(
    states.map((state, index) => [index, { id: index, state, flags: [] }])
  );

describe('systems', () => {
  it('are unknown without keywords', () => {
    const systems = [
      getTcc({}, 'APO'),
      getTelescope({}, getInterlocks({}), NOW),
      getEnclosure({}),
      getFps({}, new Map()),
      getGuider({}, LIMITS),
      getHal({}),
      getBoss({}, 'APO'),
      getBoss({}, 'LCO'),
      getApogee({}),
      getAlerts({}, false),
      getDisk([]),
    ];
    for (const { name, state, tone, details } of systems) {
      expect({ name, state, tone, details }).toEqual({
        name,
        state: 'Unknown',
        tone: 'unknown',
        details: [],
      });
    }
    expect(getSummary(systems)).toEqual({
      text: '11 not known',
      severity: 'normal',
    });
  });

  it('only use the keywords of their observatory', () => {
    const actors = (observatory: string) =>
      new Set(getSystemKeywords(observatory).map((name) => name.split('.')[0]));
    expect(actors('APO')).not.toContain('yao');
    expect(actors('LCO')).not.toContain('boss');
    expect(actors('LCO')).not.toContain('mcp');
  });
});

describe('getUpdateCommands', () => {
  it('only asks the actors of the observatory for their status', () => {
    const common = [
      'jaeger status',
      'cherno status',
      'hal status',
      'apogee status',
      'alerts status',
    ];
    expect(getUpdateCommands('APO')).toEqual([
      'tcc show status',
      'mcp info',
      'apo status',
      'boss status',
      ...common,
    ]);
    expect(getUpdateCommands('LCO')).toEqual([
      'lcotcc device status',
      'yao status',
      'yao mech status',
      ...common,
    ]);
  });
});

describe('getTcc', () => {
  const values = {
    'tcc.AxePos': [121, 60.04, 0.5],
    'tcc.AxisCmdState': ['Tracking', 'Tracking', 'Tracking'],
    'tcc.AxisErrCode': ['OK', 'OK', 'OK'],
  };

  it('shows the position', () => {
    expect(getTcc(toKeywords(values), 'APO')).toMatchObject({
      state: 'Tracking',
      tone: 'success',
      details: [{ text: 'Az 121.0°, Alt 60.0°, Rot 0.5°' }],
    });
  });

  it('is not a problem that it is halted', () => {
    const keywords = toKeywords({
      ...values,
      'tcc.AxisCmdState': ['Halted', 'Halted', 'NotAvailable'],
      'tcc.AxisErrCode': ['HaltRequested', 'HaltRequested', 'NotAvailable'],
    });
    expect(getTcc(keywords, 'APO')).toMatchObject({
      state: 'Halted',
      tone: 'success',
    });
  });

  it('does not need the errors of the axes at LCO, which are not sent', () => {
    const received = {
      'tcc.AxePos': [0.1, 26.5, 180],
      'tcc.AxisCmdState': ['Halted', 'Halted', 'Halted'],
    };
    const keywords = toKeywords(received);
    expect(getTcc(keywords, 'LCO')).toMatchObject({
      state: 'Halted',
      tone: 'success',
    });
    expect(getTcc(keywords, 'APO').tone).toBe('unknown');

    for (const name of Object.keys(received)) {
      const incomplete = { ...keywords, [name]: undefined };
      expect(getTcc(incomplete, 'LCO').tone).toBe('unknown');
    }
  });

  it('has the errors of the axes first', () => {
    const keywords = toKeywords({
      ...values,
      'tcc.AxisErrCode': ['OK', 'MaxPos', 'OK'],
      'tcc.AltStat': [0, 0, 0, 1 << 13],
    });
    const tcc = getTcc(keywords, 'APO');
    expect(tcc.tone).toBe('error');
    expect(tcc.details[0].text).toBe('Alt: MaxPos, Stop button');
  });

  describe('with the stop buttons', () => {
    const stopped = [0, 0, 0, (1 << 13) | (1 << 12) | (1 << 11)];
    const halted = {
      ...values,
      'tcc.AxisCmdState': ['Halted', 'Halted', 'Halted'],
      'tcc.AxisErrCode': ['HaltRequested', 'HaltRequested', 'HaltRequested'],
      'tcc.AzStat': stopped,
      'tcc.AltStat': stopped,
      'tcc.RotStat': stopped,
    };
    const get = (other: Record<string, unknown[]> = {}) =>
      getTcc(toKeywords({ ...halted, ...other }), 'APO');

    it('only has a warning if the telescope is halted', () => {
      expect(get()).toMatchObject({
        state: 'Halted',
        tone: 'warning',
        details: [
          { text: 'Stop button', severity: 'warning' },
          { severity: 'normal' },
        ],
      });
      expect(
        get({ 'tcc.AxisCmdState': ['Halted', 'Halted', 'NotAvailable'] })
          .details[0].text
      ).toBe('Stop button');
    });

    it('says which axes if they are not all', () => {
      expect(get({ 'tcc.RotStat': [0, 0, 0, 0] }).details[0].text).toBe(
        'Az, Alt: Stop button'
      );
    });

    it('is an error if there are other problems', () => {
      const limit = [0, 0, 0, stopped[3] | (1 << 6)];
      const tcc = get({ 'tcc.AltStat': limit });
      expect(tcc.tone).toBe('error');
      expect(tcc.details[0].text).toMatch(/^Alt: Reverse limit switch, /);
      expect(tcc.details[1].text).toBe('Az, Rot: Stop button');
    });

    it('is an error if the telescope should be moving, or without the button', () => {
      const states = ['Tracking', 'Tracking', 'Tracking'];
      expect(get({ 'tcc.AxisCmdState': states }).tone).toBe('error');
      const amplifier = [0, 0, 0, 1 << 12];
      expect(get({ 'tcc.AzStat': amplifier }).details[0]).toEqual({
        text: 'Az: Amplifier disabled',
        severity: 'error',
      });
    });
  });
});

describe('getTelescope', () => {
  const ok = { azimuth: true, altitude: true, rotator: true };
  const values = {
    'mcp.semaphoreOwner': ['TCC:0:0'],
    'mcp.aliveAt': [1],
  };

  it('can move', () => {
    const keywords = toKeywords(values);
    expect(getTelescope(keywords, getInterlocks(ok), NOW)).toMatchObject({
      state: 'Can move',
      tone: 'success',
    });
  });

  it('warns if the interlocks do not allow it, even if others are not known', () => {
    const interlocks = getInterlocks({ azimuth: false });
    expect(getTelescope(toKeywords(values), interlocks, NOW)).toMatchObject({
      state: 'Blocked',
      tone: 'warning',
      details: [{ text: 'Interlocks: azimuth' }, { text: 'Semaphore: TCC' }],
    });
  });

  it('warns if somebody else has the semaphore', () => {
    const keywords = toKeywords({ 'mcp.semaphoreOwner': ['someone:1:2'] });
    expect(getTelescope(keywords, getInterlocks(ok), NOW).tone).toBe('warning');
  });

  it('fails if the MCP stops', () => {
    const system = getTelescope(
      toKeywords(values),
      getInterlocks(ok),
      NOW + 200_000
    );
    expect(system.tone).toBe('error');
    expect(system.details[0].text).toBe('MCP not responding');
  });
});

describe('getEnclosure', () => {
  const values = {
    'apo.encl25m': [1],
    'apo.airTempPT': [12],
    'apo.airtemp': [12],
    'apo.dewpoint': [2],
    'apo.humidity': [40],
    'apo.winds25m': [10],
  };

  it('has the weather', () => {
    expect(getEnclosure(toKeywords(values))).toMatchObject({
      window: 'mcp',
      state: 'Open',
      tone: 'success',
      details: [
        { text: 'Temp. 12.0 °C' },
        { text: 'RH 40 %' },
        { text: 'Wind 10 mph' },
      ],
    });
  });

  it('only has the dew point if the temperature is close to it', () => {
    const getDetails = (dewPoint: number) =>
      getEnclosure(
        toKeywords({ ...values, 'apo.dewpoint': [dewPoint] })
      ).details.map(({ text }) => text);
    expect(getDetails(7)).toEqual(['Temp. 12.0 °C', 'RH 40 %', 'Wind 10 mph']);
    expect(getDetails(8)[0]).toBe('4.0 °C over dew point');
  });

  it('has the worst values first', () => {
    const keywords = toKeywords({
      ...values,
      'apo.encl25m': [0],
      'apo.humidity': [80],
      'apo.winds25m': [40],
    });
    expect(getEnclosure(keywords)).toMatchObject({
      state: 'Closed',
      tone: 'error',
      details: [
        { text: 'Wind 40 mph', severity: 'error' },
        { text: 'RH 80 %', severity: 'warning' },
        { text: 'Temp. 12.0 °C', severity: 'normal' },
      ],
    });
  });

  it('uses the wind at the site if it is not known at the telescope', () => {
    const keywords = toKeywords({
      ...values,
      'apo.winds25m': [-999],
      'apo.winds': [32],
    });
    expect(getEnclosure(keywords)).toMatchObject({
      tone: 'warning',
      details: [{ text: 'Wind 32 mph' }, {}, {}],
    });
  });

  it('does not say that it is fine if a value is not known', () => {
    const keywords = toKeywords({ ...values, 'apo.humidity': [-999] });
    expect(getEnclosure(keywords).tone).toBe('unknown');
  });
});

describe('getFps', () => {
  const values = {
    'jaeger.fps_status': ['0x1'],
    'jaeger.folded': [false],
    'jaeger.locked': [false],
    'jaeger.configuration_loaded': [1234, 5, 6],
    'jaeger.n_positioners': [3],
  };

  it('does not warn about the disabled robots', () => {
    const positioners = toPositioners('ready', 'disabled', 'offline');
    expect(getFps(toKeywords(values), positioners)).toMatchObject({
      state: 'Configured',
      tone: 'success',
      details: [{ text: 'Configuration 1234' }, { text: '2 robots disabled' }],
    });
  });

  it('does not count them if some are missing', () => {
    const { details } = getFps(toKeywords(values), toPositioners('disabled'));
    expect(details).toHaveLength(1);
  });

  it('has the collisions and the alerts', () => {
    const keywords = toKeywords({
      ...values,
      'jaeger.locked': [true],
      'jaeger.alert_dew_point': [1],
    });
    expect(getFps(keywords, toPositioners('collided'))).toMatchObject({
      state: 'Locked',
      tone: 'error',
      details: [{ text: '1 collided' }, { text: 'Close to dew point' }],
    });
  });
});

describe('getHal', () => {
  it('has the macros that are running', () => {
    expect(getHal(toKeywords({ 'hal.running_macros': [] }))).toMatchObject({
      state: 'Idle',
      tone: 'success',
    });
    const keywords = toKeywords({ 'hal.running_macros': ['goto_field'] });
    expect(getHal(keywords)).toMatchObject({
      state: 'Running',
      details: [{ text: 'Goto field' }],
    });
  });
});

describe('getGuider', () => {
  const values = {
    'cherno.acquisition_valid': [true],
    'cherno.guide_rms': [1, 0, 0, 0.8],
  };

  it('only has the RMS while guiding', () => {
    const guiding = toKeywords({ ...values, 'cherno.guider_status': ['0x2'] });
    expect(getGuider(guiding, LIMITS)).toMatchObject({
      state: 'Exposing',
      tone: 'warning',
      details: [{ text: 'RMS 0.8″' }],
    });
    const idle = toKeywords({ ...values, 'cherno.guider_status': ['0x1'] });
    expect(getGuider(idle, LIMITS)).toMatchObject({
      state: 'Idle',
      tone: 'success',
      details: [],
    });
  });

  it('has the failures', () => {
    const keywords = toKeywords({ 'cherno.guider_status': ['0x21'] });
    expect(getGuider(keywords, LIMITS).tone).toBe('error');
  });
});

describe('getBoss', () => {
  const values = {
    'boss.exposureState': ['IDLE', 0, 0],
    'boss.SP1R0CCDTempRead': [-120],
    'boss.SP1B2CCDTempRead': [-100],
    'boss.camCheck': [],
  };

  it('has the temperatures at APO', () => {
    expect(getBoss(toKeywords(values), 'APO')).toMatchObject({
      state: 'Idle',
      tone: 'success',
      details: [{ text: 'CCD temperature -120.0, -100.0 °C' }],
    });
  });

  it('has what is out of range at APO', () => {
    const keywords = toKeywords({
      ...values,
      'boss.camCheck': ['SP1RedIonPump', 'SP1R0CCDTempRead', 'A', 'B', 'C'],
    });
    expect(getBoss(keywords, 'APO')).toMatchObject({
      tone: 'error',
      details: [
        { text: 'SP1R0CCDTempRead', severity: 'error' },
        { text: 'SP1RedIonPump, A, B, and 1 more', severity: 'warning' },
        { severity: 'normal' },
      ],
    });
  });

  it('works at LCO', () => {
    const lco = {
      'yao.sp2_status_names': ['IDLE', 'POWERON'],
      'yao.r2_ccd_temp_alert': [0],
      'yao.b2_ccd_temp_alert': [0],
      'yao.r2_ln2_temp_alert': [0],
      'yao.b2_ln2_temp_alert': [0],
    };
    expect(getBoss(toKeywords(lco), 'LCO')).toMatchObject({
      state: 'Idle',
      tone: 'success',
    });
    const bad = toKeywords({
      ...lco,
      'yao.sp2_status_names': ['IDLE', 'POWEROFF'],
      'yao.r2_ccd_temp_alert': [1],
    });
    expect(getBoss(bad, 'LCO')).toMatchObject({
      tone: 'error',
      details: [
        { text: 'Out of range: red CCD temperature' },
        { text: 'CCD power off' },
      ],
    });
  });
});

describe('getApogee', () => {
  const values = {
    'apogee.exposureState': ['EXPOSING', 'Object', 10, 'x'],
    'apogee.arrayPower': [1],
    'apogee.vacuum': [1e-7],
    'apogee.vacuumAlarm': [0],
    'apogee.ln2Level': [90],
    'apogee.ln2Alarm': [0],
    'apogee.tempNames': ['a'],
    'apogee.temps': [80],
    'apogee.tempAlarms': [0],
    'apogee.tempThresholds': [90],
  };

  it('has the vacuum and the nitrogen', () => {
    expect(getApogee(toKeywords(values))).toMatchObject({
      state: 'Exposing',
      tone: 'success',
      details: [{ text: 'Vacuum 1.0e-07 Torr' }, { text: 'LN2 90 %' }],
    });
  });

  it('has the alarms, also those of the temperatures', () => {
    const keywords = toKeywords({ ...values, 'apogee.tempAlarms': [1] });
    expect(getApogee(keywords)).toMatchObject({
      tone: 'error',
      details: [{ text: 'a 80.0 K', severity: 'error' }, {}, {}],
    });
  });
});

describe('getAlerts', () => {
  const alert = (alertId: string, severity: string, other = {}): Alert => ({
    alertId,
    severity,
    value: '',
    isEnabled: true,
    isAcknowledged: false,
    acknowledger: null,
    timestamp: 0,
    hasTime: false,
    ...other,
  });

  it('ignores those that are disabled', () => {
    const alerts = { a: alert('a', 'critical', { isEnabled: false }) };
    expect(getAlerts(alerts, true)).toMatchObject({
      state: 'None',
      tone: 'success',
    });
  });

  it('has the most important first', () => {
    const alerts = {
      a: alert('a', 'warn'),
      b: alert('b', 'critical'),
      c: alert('c', 'serious', { isAcknowledged: true }),
    };
    expect(getAlerts(alerts, true)).toMatchObject({
      state: '3 active',
      tone: 'error',
      details: [{ text: 'b' }, { text: 'a' }, { text: '1 acknowledged' }],
    });
  });

  it('is not known how important they are without the details', () => {
    expect(getAlerts({ a: alert('a', '?') }, true).tone).toBe('unknown');
  });
});

describe('getDisk', () => {
  const toHistory = (...items: unknown[][]) =>
    items.map(
      (values, id) =>
        ({ id, date: NOW, name: 'apo.diskspace', values }) as Keyword
    );

  it('has the space used in each mount point, with the last values', () => {
    expect(
      getDisk(
        toHistory(
          ['sdss5-hub', '/home', 100, 5],
          ['sdss5-hub', '/data', 1000, 660],
          ['sdss5-hub', '/home', 100, 50]
        )
      )
    ).toMatchObject({
      state: '-',
      tone: 'success',
      details: [
        { text: '/data 34%', severity: 'normal' },
        { text: '/home 50%', severity: 'normal' },
      ],
    });
  });

  it('does not have the root', () => {
    const root = ['sdss5-hub', '/', 100, 1];
    const { tone, details } = getDisk(
      toHistory(root, ['sdss5-hub', '/data', 100, 50])
    );
    expect(tone).toBe('success');
    expect(details).toEqual([{ text: '/data 50%', severity: 'normal' }]);
  });

  it('is an error over the limit', () => {
    const values = (free: number) => ['sdss5-hub', '/home', 100, free];
    const data = ['sdss5-hub', '/data', 100, 50];
    expect(getDisk(toHistory(values(10))).tone).toBe('success');
    expect(getDisk(toHistory(data, values(9)))).toMatchObject({
      tone: 'error',
      details: [
        { text: '/home 91%', severity: 'error' },
        { text: '/data 50%' },
      ],
    });
  });

  it('accepts incomplete values', () => {
    expect(getDisk(toHistory([], ['sdss5-hub'])).state).toBe('Unknown');
    expect(
      getDisk(toHistory(['h', '/a', 0, 0], ['h', '/b', 10]))
    ).toMatchObject({
      tone: 'unknown',
      details: [{ text: '/a ?' }, { text: '/b ?' }],
    });
  });
});

describe('getSummary', () => {
  it('counts the systems with problems', () => {
    const system = getHal(toKeywords({ 'hal.running_macros': [] }));
    expect(getSummary([system]).text).toBe('No problems');
    expect(
      getSummary([
        system,
        { ...system, tone: 'error' },
        { ...system, tone: 'warning' },
        { ...system, tone: 'unknown' },
      ])
    ).toEqual({
      text: '1 with errors, 1 with warnings, 1 not known',
      severity: 'error',
    });
  });
});
