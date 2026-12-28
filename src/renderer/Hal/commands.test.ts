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
  getExposeErrors,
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

// The stages of the macro, as HAL names them in `-s`.
const GOTO_STAGES =
  'slew,reconfigure,fvc,reslew,lamps,boss_flat,boss_hartmann,boss_arcs,acquire,guide';

const EXPOSE = {
  stages: [],
  autoTimes: true,
  bossTime: '900',
  apogeeReads: '',
  count: '1',
  pairs: true,
};

describe('gotoFieldCommand', () => {
  it('uses auto mode, all the stages, or those selected', () => {
    expect(getGotoFieldCommand(GOTO)).toBe(
      'hal goto-field --auto --keep-offsets'
    );
    // #62: HAL does not start goto-field with no stages: all of them are named.
    expect(getGotoFieldCommand({ ...GOTO, stages: [] })).toBe(
      `hal goto-field -s ${GOTO_STAGES} --keep-offsets`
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
      `hal goto-field -s ${GOTO_STAGES} --guider-time 5 --fixed-altaz --no-keep-offsets --with-hartmann`
    );
  });
});

describe('exposeCommand', () => {
  const boss = { ...EXPOSE, stages: ['expose_boss'] };
  const apogee = { ...EXPOSE, stages: ['expose_apogee'], apogeeReads: '46' };

  it('does not send times in auto mode', () => {
    expect(getExposeCommand(EXPOSE)).toBe('hal expose --pairs --count 1');
    expect(getExposeCommand(boss)).toBe(
      'hal expose -s expose_boss --pairs --count 1'
    );
  });

  it('sends the times of the instruments that expose', () => {
    const manual = { ...EXPOSE, autoTimes: false, bossTime: ' 600.5 ' };
    expect(getExposeCommand(manual)).toBe(
      'hal expose --pairs -b 600.5 --count 1'
    );
    expect(getExposeCommand({ ...manual, apogeeReads: '30' })).toBe(
      'hal expose --pairs -b 600.5 --reads 30 --count 1'
    );
    expect(
      getExposeCommand({
        ...manual,
        stages: ['expose_boss'],
        apogeeReads: '30',
        pairs: false,
      })
    ).toBe('hal expose -s expose_boss --no-pairs -b 600.5 --count 1');
  });

  it('always sends the reads if only APOGEE exposes', () => {
    const command = 'hal expose -s expose_apogee --pairs --reads 46 --count 1';
    expect(getExposeCommand(apogee)).toBe(command);
    expect(getExposeCommand({ ...apogee, autoTimes: false })).toBe(command);
    expect(getExposeCommand({ ...apogee, apogeeReads: '' })).toBeNull();
  });

  it('modifies the macro that is running', () => {
    expect(
      getExposeCommand({ ...EXPOSE, autoTimes: false, count: '3' }, true)
    ).toBe('hal expose --modify --pairs -b 900 --count 3');
  });

  it('only checks the values that are used', () => {
    const wrong = { ...EXPOSE, bossTime: 'x', apogeeReads: 'x' };
    expect(getExposeCommand(wrong)).toBe('hal expose --pairs --count 1');
    expect(getExposeErrors({ ...wrong, autoTimes: false })).toEqual({
      bossTime: true,
      apogeeReads: true,
      count: false,
    });
    expect(getExposeErrors({ ...apogee, bossTime: 'x', count: '0' })).toEqual({
      bossTime: false,
      apogeeReads: false,
      count: true,
    });
    for (const bossTime of ['', '0', '-1', '1e3', '900 --stop']) {
      const options = { ...EXPOSE, autoTimes: false, bossTime };
      expect(getExposeCommand(options), bossTime).toBeNull();
    }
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
