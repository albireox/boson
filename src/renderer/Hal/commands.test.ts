/*
 *  @Author: José Sánchez-Gallego (gallegoj@uw.edu)
 *  @Date: 2026-12-24
 *  @Filename: commands.test.ts
 *  @License: BSD 3-clause (http://www.opensource.org/licenses/BSD-3-Clause)
 */

import { describe, expect, it } from 'vite-plus/test';
import {
  getAutoPilotCountCommand,
  getAutoPilotHartmannCommand,
  getAutoPilotMacroName,
  getAutoPilotStartCommand,
  getAutoPilotStopCommand,
  getExposeCommand,
  getGotoFieldCommand,
  getLoadDesignCommand,
  getPauseCommand,
  parseCount,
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
    expect(getGotoFieldCommand(GOTO)).toBe(
      'hal goto-field --auto --keep-offsets'
    );
    expect(getGotoFieldCommand({ ...GOTO, stages: [] })).toBe(
      'hal goto-field --keep-offsets'
    );
    expect(getGotoFieldCommand({ ...GOTO, stages: ['fvc', 'slew'] })).toBe(
      'hal goto-field -s fvc,slew --keep-offsets'
    );
  });

  it('adds the options in order', () => {
    expect(
      getGotoFieldCommand({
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
    expect(getExposeCommand(EXPOSE)).toBe('hal expose --pairs --count 1');
  });

  it('sends the BOSS time if BOSS is exposing', () => {
    expect(getExposeCommand({ ...EXPOSE, stages: [] })).toBe(
      'hal expose --pairs -b 900 --count 1'
    );
    expect(
      getExposeCommand({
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
      getExposeCommand({
        ...EXPOSE,
        stages: ['expose_apogee'],
        apogeeReads: '',
      })
    ).toBe('hal expose -s expose_apogee --pairs --reads 46 --count 1');
  });

  it('modifies the count', () => {
    expect(getExposeCommand(EXPOSE, '3')).toBe(
      'hal expose --modify --pairs --count 3'
    );
  });

  it('only changes the count to a positive number', () => {
    expect(parseCount(' 3 ')).toBe('3');
    expect(parseCount('012')).toBe('12');
    for (const typed of ['', ' ', '0', '-1', '1.5', '1e3', 'a', '1 --now']) {
      expect(parseCount(typed), typed).toBeNull();
    }
  });
});

describe('auto-pilot', () => {
  it('depends on the version of HAL', () => {
    expect(getAutoPilotMacroName(undefined)).toBe('auto-pilot');
    expect(getAutoPilotMacroName('1.1.9')).toBe('auto');
    expect(getAutoPilotMacroName('1.2.0')).toBe('auto_pilot');
    expect(getAutoPilotMacroName('2.0.0')).toBe('auto_pilot');
  });

  it('builds the commands', () => {
    const options = { preload: '300', count: '1', hartmann: false };
    expect(getAutoPilotStartCommand('auto_pilot', options)).toBe(
      'hal auto-pilot --preload-ahead 300 --count 1 '
    );
    expect(
      getAutoPilotStartCommand('auto', { ...options, hartmann: true })
    ).toBe('hal auto --preload-ahead 300 --count 1 --add-hartmann');
    expect(getAutoPilotStopCommand('auto_pilot', false)).toBe(
      'hal auto-pilot --stop '
    );
    expect(getAutoPilotStopCommand('auto', true)).toBe('hal auto --stop --now');
    expect(getAutoPilotHartmannCommand('auto_pilot', false)).toBe(
      'hal auto-pilot --remove-hartmann'
    );
    expect(getAutoPilotHartmannCommand('auto', true)).toBe(
      'hal auto --add-hartmann'
    );
    expect(getAutoPilotCountCommand('2')).toBe('hal auto --modify --count 2');
  });
});

describe('other commands', () => {
  it('pauses and resumes', () => {
    expect(getPauseCommand('expose', false)).toBe('hal expose --pause');
    expect(getPauseCommand('auto', true)).toBe('hal auto --resume');
  });

  it('loads designs', () => {
    expect(getLoadDesignCommand(' 1234 ')).toBe(
      'jaeger configuration load 1234'
    );
    for (const typed of ['0', '-1', '12.5', '1e3', '12 --force', 'a']) {
      expect(getLoadDesignCommand(typed), typed).toBeNull();
    }
  });

  it('loads the next design if there is no number', () => {
    expect(getLoadDesignCommand('')).toBe('jaeger configuration load');
    expect(getLoadDesignCommand('  ')).toBe('jaeger configuration load');
  });

  it('builds the script commands', () => {
    expect(scriptCommands.getSteps('a')).toBe('hal script get-steps a');
    expect(scriptCommands.run('a')).toBe('hal script run a');
    expect(scriptCommands.cancel('a')).toBe('hal script cancel a');
  });
});
