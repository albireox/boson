import type Command from 'main/tron/command';
import parseDecimal from './parseDecimal';
import type { ScriptRun } from './useScriptRun';

export interface GridPoint {
  az: number;
  alt: number;
}

export type StarState = 'measuring' | 'measured' | 'failed' | 'skipped';

export interface PointingOptions {
  minMag: number;
  maxMag: number;
  rotation: string;
  exposures: number;
  exposureTime: number;
  settlingTime: number;
}

export function parseGrid(text: string): GridPoint[] {
  const points: GridPoint[] = [];
  text.split(/\r\n?|\n/).forEach((raw, index) => {
    const line = raw.trim();
    if (!line || /^[#!]/.test(line)) return;
    const fields = line.split(/\s+/).map(parseDecimal);
    const [az, alt] = fields;
    if (fields.length !== 2 || !Number.isFinite(az) || !Number.isFinite(alt) || alt < 0 || alt > 90) {
      throw new Error(`Grid line ${index + 1}: enter azimuth and altitude in degrees.`);
    }
    points.push({ az, alt });
  });
  if (!points.length) throw new Error('The grid contains no points.');
  return points;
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

export async function readInstrument(run: ScriptRun) {
  const instrument = await run.command('tcc show inst/full');
  const [probe] = keyword(instrument, 'ptErrProbe');
  const info = keywordRows(instrument, 'gProbeInfo').reverse().find((row) => row[0] === probe);
  if (typeof probe !== 'number' || !Number.isInteger(probe) || probe < 1 || info?.[1] !== true) {
    throw new Error('No enabled pointing error probe was reported by the TCC.');
  }
  const [position] = keyword(instrument, 'instPos');
  if (typeof position !== 'string' || !position.trim() || position === '?') {
    throw new Error('Instrument position was not reported by the TCC.');
  }
  return { probe, position };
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
  probe: number,
  label: string,
  isSkipped: () => boolean
) {
  const { minMag, maxMag, rotation } = options();
  run.report(`Slewing to ${label}`);
  const track = await run.command(
    `tcc track ${point.az.toFixed(7)}, ${point.alt.toFixed(7)} obs/pterr/rottype=${rotation}/rotang=0/magRange=(${minMag}, ${maxMag})`
  );
  const reference = keyword(track, 'ptRefStar');
  const [ra, dec] = numbers(reference, 2, 'ptRefStar');
  const [, , , , , , system, epoch] = reference;
  if (typeof system !== 'string' || !/^\w+$/.test(system) || typeof epoch !== 'number' || !Number.isFinite(epoch)) {
    throw new Error('Invalid reference star coordinates reported by the TCC.');
  }

  await run.checkpoint();
  if (isSkipped()) return null;
  const { settlingTime } = options();
  if (settlingTime > 0) run.report(`Settling on ${label}`);
  await run.wait(settlingTime);
  const { exposures } = options();

  let data: number[] = [];
  for (let exposure = 1; exposure <= exposures; exposure += 1) {
    await run.checkpoint();
    if (isSkipped()) return null;
    run.report(`Exposing ${label} · ${exposure} of ${exposures}`);
    const find = await run.command(`guider findstar time=${options().exposureTime}`);
    await run.checkpoint();
    if (isSkipped()) return null;
    const star = keywordRows(find, 'ecam_star')[0] ?? [];
    const [x, y] = numbers(star.slice(1), 2, 'ecam_star');
    const correction = await run.command(
      `tcc ptcorr ${ra.toFixed(6)}, ${dec.toFixed(6)} ${system}=${epoch} ${(x * 2).toFixed(2)}, ${(y * 2).toFixed(2)} GImage=${probe}`
    );
    await run.checkpoint();
    if (isSkipped()) return null;
    const [azError, altError] = numbers(keyword(correction, 'ptCorr'), 2, 'ptCorr');
    data = numbers(keyword(correction, 'ptData'), 5, 'ptData');
    await run.command(`tcc offset/computed calib ${-azError}, ${-altError}`);
  }

  const [desiredAz, desiredAlt, mountAz, mountAlt, rotator] = data;
  const row = [180 - desiredAz, desiredAlt, 180 - mountAz, mountAlt]
    .map((value) => value.toFixed(6).padStart(11))
    .concat(rotator.toFixed(5).padStart(10))
    .join(' ');
  const [objectName] = keyword(track, 'objName');
  return { row, name: typeof objectName === 'string' ? objectName.replace(/[\r\n]/g, ' ') : '?' };
}
