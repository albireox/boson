/*
 *  @Author: José Sánchez-Gallego (gallegoj@uw.edu)
 *  @Date: 2026-12-24
 *  @Filename: commands.test.ts
 *  @License: BSD 3-clause (http://www.opensource.org/licenses/BSD-3-Clause)
 */

import { describe, expect, it } from 'vite-plus/test';
import {
  autoPilotCountCommand,
  autoPilotHartmannCommand,
  autoPilotMacroName,
  autoPilotStartCommand,
  autoPilotStopCommand,
  exposeCommand,
  gotoFieldCommand,
  loadDesignCommand,
  pauseCommand,
  scriptCommands,
} from './commands';

const GOTO = {
  stages: ['auto'],
  guiderTime: '',
  fixedAltAz: false,
  keepOffsets: true,
  hartmann: false,
};

const EXPOSE = {
  stages: ['auto'],
  bossTime: '900',
  apogeeReads: '46',
  count: '1',
  pairs: true,
};

describe('gotoFieldCommand', () => {
  it('uses auto mode, all the stages, or those selected', () => {
    expect(gotoFieldCommand(GOTO)).toBe('hal goto-field --auto --keep-offsets');
    expect(gotoFieldCommand({ ...GOTO, stages: [] })).toBe(
      'hal goto-field --keep-offsets'
    );
    expect(gotoFieldCommand({ ...GOTO, stages: ['fvc', 'slew'] })).toBe(
      'hal goto-field -s fvc,slew --keep-offsets'
    );
  });

  it('adds the options in order', () => {
    expect(
      gotoFieldCommand({
        stages: [],
        guiderTime: ' 5 ',
        fixedAltAz: true,
        keepOffsets: false,
        hartmann: true,
      })
    ).toBe(
      'hal goto-field --guider-time 5 --fixed-altaz --no-keep-offsets --with-hartmann'
    );
  });
});

describe('exposeCommand', () => {
  it('does not send times in auto mode', () => {
    expect(exposeCommand(EXPOSE)).toBe('hal expose --pairs --count 1');
  });

  it('sends the BOSS time if BOSS is exposing', () => {
    expect(exposeCommand({ ...EXPOSE, stages: [] })).toBe(
      'hal expose --pairs -b 900 --count 1'
    );
    expect(
      exposeCommand({
        ...EXPOSE,
        stages: ['expose_apogee', 'expose_boss'],
        bossTime: '',
        count: '',
        pairs: false,
      })
    ).toBe(
      'hal expose -s expose_apogee,expose_boss --no-pairs -b 900 --count 1'
    );
  });

  it('sends the reads only for APOGEE', () => {
    expect(
      exposeCommand({ ...EXPOSE, stages: ['expose_apogee'], apogeeReads: '' })
    ).toBe('hal expose -s expose_apogee --pairs --reads 46 --count 1');
  });

  it('modifies the count', () => {
    expect(exposeCommand(EXPOSE, '3')).toBe(
      'hal expose --modify --pairs --count 3'
    );
    expect(exposeCommand({ ...EXPOSE, count: '2' }, '')).toBe(
      'hal expose --modify --pairs --count 2'
    );
  });
});

describe('auto-pilot', () => {
  it('depends on the version of HAL', () => {
    expect(autoPilotMacroName(undefined)).toBe('auto-pilot');
    expect(autoPilotMacroName('1.1.9')).toBe('auto');
    expect(autoPilotMacroName('1.2.0')).toBe('auto_pilot');
    expect(autoPilotMacroName('2.0.0')).toBe('auto_pilot');
  });

  it('builds the commands', () => {
    const options = { preload: '300', count: '1', hartmann: false };
    expect(autoPilotStartCommand('auto_pilot', options)).toBe(
      'hal auto-pilot --preload-ahead 300 --count 1 '
    );
    expect(autoPilotStartCommand('auto', { ...options, hartmann: true })).toBe(
      'hal auto --preload-ahead 300 --count 1 --add-hartmann'
    );
    expect(autoPilotStopCommand('auto_pilot', false)).toBe(
      'hal auto-pilot --stop '
    );
    expect(autoPilotStopCommand('auto', true)).toBe('hal auto --stop --now');
    expect(autoPilotHartmannCommand('auto_pilot', false)).toBe(
      'hal auto-pilot --remove-hartmann'
    );
    expect(autoPilotHartmannCommand('auto', true)).toBe(
      'hal auto --add-hartmann'
    );
    expect(autoPilotCountCommand('2')).toBe('hal auto --modify --count 2');
  });
});

describe('other commands', () => {
  it('pauses and resumes', () => {
    expect(pauseCommand('expose', false)).toBe('hal expose --pause');
    expect(pauseCommand('auto', true)).toBe('hal auto --resume');
  });

  it('loads designs', () => {
    expect(loadDesignCommand(' 1234 ')).toBe('jaeger configuration load 1234');
    for (const typed of ['', '0', '-1', '12.5', '1e3', '12 --force', 'a']) {
      expect(loadDesignCommand(typed), typed).toBeNull();
    }
  });

  it('builds the script commands', () => {
    expect(scriptCommands.getSteps('a')).toBe('hal script get-steps a');
    expect(scriptCommands.run('a')).toBe('hal script run a');
    expect(scriptCommands.cancel('a')).toBe('hal script cancel a');
  });
});
