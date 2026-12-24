import type Command from 'main/tron/command';
import { CommandStatus } from 'main/tron/types';
import parseDecimal from './parseDecimal';
import type { ScriptRun } from './useScriptRun';
import type usePointingKeywords from './usePointingKeywords';

export interface GridPoint {
  az: number;
  alt: number;
}

export type StarState = 'measuring' | 'measured' | 'failed';

interface StarMeasurement {
  x: number;
  y: number;
  fwhm: unknown;
  sky: unknown;
  amplitude: unknown;
}

export interface GuideProbe {
  number: number;
  enabled: boolean;
  center: [number, number];
  minimum: unknown[];
  maximum: unknown[];
  rotationXY: unknown[];
  rotationAngle: unknown;
}

const binFactor = 2;
// The STUI pointing probe calibration is fixed for the APO instrument.
const probeScale = [26629.4, 25808.4];

function probeGeometry(probe: GuideProbe) {
  const [x, y] = probe.center;
  return {
    ...probe,
    binnedCenter: [x / binFactor, y / binFactor],
    scale: probeScale,
    arcsecPerPixel: 7200 / (Math.abs(probeScale[0]) + Math.abs(probeScale[1])),
  };
}

export interface PointingOptions {
  minMag: number;
  maxMag: number;
  rotation: string;
  exposures: number;
  exposureTime: number;
  settlingTime: number;
}

export function parseGrid(text: string) {
  const points: GridPoint[] = [];
  const warnings: string[] = [];
  text.split(/\r\n?|\n/).forEach((raw, index) => {
    const line = raw.trim();
    if (!line || /^[#!]/.test(line)) return;
    const fields = line.split(/\s+/).map(parseDecimal);
    const [az, alt] = fields;
    if (fields.length !== 2 || !Number.isFinite(az) || !Number.isFinite(alt) || alt < 0 || alt > 90) {
      warnings.push(`Skipped grid line ${index + 1}: ${line}`);
      return;
    }
    points.push({ az, alt });
  });
  if (!points.length) throw new Error([...warnings, 'The grid contains no valid points.'].join('\n'));
  return { points, warnings };
}

function keywordRows(command: Command, name: string): unknown[][] {
  const actor = command.actor.toLowerCase();
  return command.replies
    .filter((reply) => reply.sender.toLowerCase() === actor)
    .flatMap((reply) => reply.keywords)
    .filter((keyword) => keyword.name.toLowerCase() === name.toLowerCase())
    .map((keyword) => keyword.values);
}

function keyword(command: Command, name: string): unknown[] {
  return keywordRows(command, name).at(-1) ?? [];
}

function numbers(values: unknown[], count: number, name: string): number[] {
  if (values.length < count || !values.slice(0, count).every((value) =>
    typeof value === 'number' && Number.isFinite(value)
  )) {
    throw new Error(`Missing or invalid ${name} from ${name === 'ecam_star' ? 'guider' : 'TCC'}.`);
  }
  return values.slice(0, count) as number[];
}

export async function readInstrument(run: ScriptRun, model: ReturnType<typeof usePointingKeywords>) {
  if (run.simulation) {
    return {
      probe: probeGeometry({
        number: 1, enabled: true, center: [512, 512],
        minimum: [], maximum: [], rotationXY: [], rotationAngle: undefined,
      }),
      position: 'ecam_0deg',
    };
  }
  const instrument = await run.command('tcc show inst/full');
  // Only fall back when the reply omitted the keyword. An explicitly empty
  // field invalidates the previous instrument value.
  const [probe] = keywordRows(instrument, 'ptErrProbe').at(-1) ?? [model.value('PtErrProbe')];
  if (typeof probe !== 'number' || !Number.isInteger(probe) || probe < 1) {
    throw new Error('No valid pointing error probe was reported by the TCC.');
  }
  const rows = keywordRows(instrument, 'gProbeInfo');
  const lastReset = rows.map((row) => row[0]).lastIndexOf(1);
  const latest = rows.slice(Math.max(0, lastReset));
  const info = latest.reverse().find((row) => row[0] === probe)
    ?? (lastReset < 0 ? model.probe(probe) : undefined);
  if (!info) throw new Error(`No data for pointing error probe ${probe}.`);
  if (info[1] !== true && info[1] !== 1) throw new Error(`Pointing error probe ${probe} is disabled.`);
  const [x, y] = numbers(info.slice(2), 2, 'gProbeInfo');
  const [position] = keywordRows(instrument, 'instPos').at(-1) ?? [model.value('InstPos')];
  if (typeof position !== 'string' || !position.trim() || position === '?') {
    throw new Error('Instrument position was not reported by the TCC.');
  }
  return {
    probe: probeGeometry({
      number: probe, enabled: true, center: [x, y],
      minimum: info.slice(4, 6), maximum: info.slice(6, 8),
      rotationXY: info.slice(8, 10), rotationAngle: info[10],
    }),
    position,
  };
}

export function pointingHeader(date: string, position: string): string {
  const rotation = position.toLowerCase() === 'na2'
    ? ': ROTL\n'
    : position.toLowerCase() === 'tr2' ? ': ROTTEL\n' : '';
  return [
    '! Caption record:',
    `SDSS APO 2.5m Pointing Data ${date}`,
    '! Option record: ALTAZ followed by rotator code, if applicable',
    ': ALTAZ',
    `${rotation}! Run parameters: telescope latitude deg min sec`,
    '32 46 49.30',
    '! Pointing data (TPOINT format #4):',
    '!',
    '! All angles are in degrees',
    '! Azimuth uses the convention: N=0, E=90 (unlike the TCC, which uses S=0, E=90)',
    '!',
    '!  Desired Phys            Actual Mount          Rot Phys',
    '! Az          Alt         Az          Alt',
    '',
  ].join('\n');
}

export async function measureStar(
  run: ScriptRun,
  point: GridPoint,
  options: () => PointingOptions,
  probe: GuideProbe,
  starNumber: number,
  total: number,
) {
  const { minMag, maxMag, rotation } = options();
  const label = `star ${starNumber} of ${total}`;
  run.report(`Slewing to ${label}`);
  run.broadcast('info', `Pointing Data script slewing to ${label}`);
  if (run.simulation && starNumber % 2 === 0) {
    throw new Error('In debug mode every other star is failed');
  }
  const track = run.simulation ? undefined : await run.command(
    `tcc track ${point.az.toFixed(7)}, ${point.alt.toFixed(7)} obs/pterr/rottype=${rotation}/rotang=0/magRange=(${minMag}, ${maxMag})`,
    false
  );
  if (track?.status === CommandStatus.Failed) throw new Error('Slew to pointing reference star failed.');
  const reference = track ? keyword(track, 'ptRefStar') : [20, 80, 0, 0, 0, 0, 'ICRS', 2000, 7];
  const [ra, dec] = numbers(reference, 2, 'ptRefStar');
  const [, , parallax, pmRA, pmDec, radialVelocity, system, epoch, magnitude] = reference;
  const referenceStar = { ra, dec, parallax, properMotion: [pmRA, pmDec], radialVelocity, system, epoch, magnitude };
  if (typeof system !== 'string' || !/^\w+$/.test(system) || typeof epoch !== 'number' || !Number.isFinite(epoch)) {
    throw new Error('Invalid reference star coordinates reported by the TCC.');
  }

  await run.checkpoint();
  const { settlingTime } = options();
  if (settlingTime > 0) run.report(`Settling on ${label}`);
  await run.wait(settlingTime);
  const { exposures } = options();

  let data: number[] = [];
  let measurement: StarMeasurement | undefined;
  for (let exposure = 1; exposure <= exposures; exposure += 1) {
    await run.checkpoint();
    run.report(`Exposing ${label} · ${exposure} of ${exposures}`);
    run.broadcast('info', `Pointing Data script exposure ${exposure} of ${exposures} for ${label}`);
    // STUI accepts a centroid even if the guider reports a failed command.
    const find = run.simulation ? undefined : await run.command(`guider findstar time=${options().exposureTime}`, false);
    await run.checkpoint();
    const star = find ? keywordRows(find, 'ecam_star')[0] ?? [] : [1, 50, 75, 2.5, 200, 1500];
    if (!star.length) throw new Error('No stars found.');
    const [x, y] = numbers(star.slice(1), 2, 'ecam_star');
    measurement = { x, y, fwhm: star[3], sky: star[4], amplitude: star[5] };
    const correction = run.simulation ? undefined : await run.command(
      `tcc ptcorr ${ra.toFixed(6)}, ${dec.toFixed(6)} ${system}=${epoch} ${(measurement.x * binFactor).toFixed(2)}, ${(measurement.y * binFactor).toFixed(2)} GImage=${probe.number}`
    );
    await run.checkpoint();
    const errors = correction ? keyword(correction, 'ptCorr') : [0.001, -0.002, 0.011, 0.012];
    const [azError, altError] = numbers(errors, 2, 'ptCorr');
    data = correction ? numbers(keyword(correction, 'ptData'), 5, 'ptData') : [20, 80, 20.001, 79.002, 45];
    if (!run.simulation) {
      const offset = await run.command(`tcc offset/computed calib ${-azError}, ${-altError}`, false);
      if (offset.status === CommandStatus.Failed) throw new Error('Offset command failed.');
    }
  }

  const [desiredAz, desiredAlt, mountAz, mountAlt, rotator] = data;
  const row = [180 - desiredAz, desiredAlt, 180 - mountAz, mountAlt]
    .map((value) => value.toFixed(6).padStart(11))
    .concat(rotator.toFixed(5).padStart(10))
    .join(' ');
  return { row, referenceStar, measurement };
}
