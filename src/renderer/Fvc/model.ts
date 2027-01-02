/*
 *  @Author: José Sánchez-Gallego (gallegoj@uw.edu)
 *  @Date: 2027-01-01
 *  @Filename: model.ts
 *  @License: BSD 3-clause (http://www.opensource.org/licenses/BSD-3-Clause)
 */

// The last loop of the FVC. In each iteration jaeger takes an image and sends its path,
// analyses it, sends the results, and corrects the positions of the robots. The last one is
// only a measurement, without a correction after it, and is the one that matters. See
// `take_fvc_loop` in `actor/commands/fvc.py`, in jaeger.

import type { Keyword, Reply } from 'renderer/api';
import { getNumber, getString } from 'renderer/keywords';

export const KEYWORDS = [
  'jaeger.fvc_filename',
  'jaeger.fvc_rms',
  'jaeger.fvc_deltarms',
  'jaeger.fvc_perc_90',
  'jaeger.fvc_percent_reached',
  'jaeger.fvc_centroid_method',
  'boson.fvcImage',
] as const;

export type FvcKeywords = Partial<
  Record<(typeof KEYWORDS)[number], Keyword | undefined>
>;

/**
 * The plots of each analysis, by the name in their files, in the order in which they are
 * created. See `FVCTransformAPO.fit` in `transforms.py`, in coordio.
 */
export const PLOTS = {
  roughTransform: 'Rough',
  similarityTransform: 'Similarity',
  zhaoBurgeTransform: 'Zhao-Burge',
} as const;

export type Plot = keyof typeof PLOTS;

/** The command that took the image. */
export type LoopKind =
  | 'loop'
  /** A loop with one iteration, in which the targets are the positions of the robots. */
  | 'snapshot'
  /** boson did not see the command. */
  | 'unknown';

/** What the window shows. */
export type Choice = 'fits' | Plot;

export type LoopState =
  /** There are no images. */
  | 'none'
  | 'running'
  | 'done'
  /** It ended with an error, but the last image was analysed. */
  | 'failed'
  /** It ended without results for the last image. */
  | 'missing'
  /** The keywords are not enough to know it. */
  | 'unknown';

/**
 * Only used if it is not known when the command ended, for example because the connection
 * was lost. An image, its analysis, and the correction take less than 30 seconds each.
 */
export const MAX_IDLE_TIME = 60_000;

/** The command of the last loop, from the replies. */
export interface LoopCommand {
  commandId: string;
  /** The last image, if boson has received it. */
  path?: string;
  outcome: 'done' | 'failed' | null;
}

function getOutcome({ code }: Reply): LoopCommand['outcome'] {
  if (code === ':') return 'done';
  return code === 'f' || code === '!' ? 'failed' : null;
}

/** Updates the command with new replies. Returns the same object if nothing changes. */
export function readReplies(
  command: LoopCommand | null,
  replies: readonly Reply[]
) {
  return replies.reduce((current, reply) => {
    const { sender, commandId, keywords } = reply;
    if (sender !== 'jaeger' || commandId === null) return current;

    let next = current;
    const image = keywords.fvc_filename;
    if (image || keywords.fvc_percent_reached) {
      const isSame = current?.commandId === commandId;
      next = isSame ? current : { commandId, outcome: null };
      if (image) next = { ...next, path: getString({ values: image }) };
    }
    const outcome = getOutcome(reply);
    return outcome && next?.commandId === commandId
      ? { ...next, outcome }
      : next;
  }, command);
}

/**
 * The path of the processed version of an image, without the dark. At APO it is also
 * mirrored. jaeger writes it a few seconds after the results.
 */
export function getProcessedPath(path: string) {
  const slash = path.lastIndexOf('/') + 1;
  return `${path.slice(0, slash)}proc-${path.slice(slash)}`;
}

/** The path of one of the plots of an image. See `process_fvc_image` in jaeger. */
export function getPlotPath(path: string, plot: Plot) {
  const root = getProcessedPath(path).replace(/\.fits?(\.gz)?$/, '');
  return `${root}.${plot}.pdf`;
}

export function getImageName(path: string) {
  return path.slice(path.lastIndexOf('/') + 1);
}

/**
 * Whether there are results for the last image, or `undefined` if the order in which they
 * were sent is not known.
 */
function hasResults(image: Keyword, result: Keyword | undefined) {
  // The copies were sent before any other value, but it is not known when.
  if (result && !result.isCopy && (image.isCopy || result.id > image.id)) {
    return true;
  }
  return image.isCopy || (result?.isCopy && result.id > image.id)
    ? undefined
    : false;
}

/** The state of the last loop. */
export function getLoopState(
  keywords: FvcKeywords,
  command: LoopCommand | null,
  now: number
): LoopState {
  const image = keywords['jaeger.fvc_filename'];
  const path = getString(image);
  if (!image || !path) return 'none';

  // The last result that jaeger sends.
  const result = keywords['jaeger.fvc_percent_reached'];
  const isAnalysed = hasResults(image, result);
  if (isAnalysed === undefined) return 'unknown';

  const isLast = command?.path === undefined || command.path === path;
  const outcome = isLast ? command?.outcome : null;
  const last = isAnalysed && result ? result : image;
  if (!outcome && now - last.date < MAX_IDLE_TIME) return 'running';
  if (!isAnalysed) return 'missing';
  return outcome === 'failed' ? 'failed' : 'done';
}

/** The type of the last loop, which the back-end gets from the command. See `fvc.rs`. */
export function getLoopKind(keywords: FvcKeywords): LoopKind {
  const image = keywords['boson.fvcImage'];
  const path = getString(keywords['jaeger.fvc_filename']);
  // It can be that of a previous image, if this one is from before connecting.
  if (!path || getString(image) !== path) return 'unknown';
  const kind = getString(image, 1);
  return kind === 'loop' || kind === 'snapshot' ? kind : 'unknown';
}

/** Whether the plots and the results are those of the end of the loop. */
export function isComplete(state: LoopState) {
  return state === 'done' || state === 'failed';
}

/** What can be shown. The plots are only available at the end of the loop. */
export function getAvailableChoice(choice: Choice, state: LoopState) {
  return isComplete(state) ? choice : 'fits';
}

export interface Metric {
  label: string;
  description: string;
  value: string;
  keyword: Keyword | undefined;
}

/** The results of the last image of the loop, or none until it ends. */
export function getMetrics(keywords: FvcKeywords, state: LoopState): Metric[] {
  const image = keywords['jaeger.fvc_filename'];
  const isSnapshot = getLoopKind(keywords) === 'snapshot';
  const noValue = state === 'unknown' || state === 'none' ? '?' : '-';

  const getMetric = (
    name: (typeof KEYWORDS)[number],
    label: string,
    description: string,
    format: (keyword: Keyword) => string | undefined
  ): Metric => {
    const keyword = keywords[name];
    const value = isComplete(state)
      ? ((keyword && format(keyword)) ?? '?')
      : noValue;
    return { label, description, value, keyword };
  };
  const formatNumber = (decimals: number, unit: string) => (key: Keyword) => {
    const value = getNumber(key);
    return value === undefined
      ? undefined
      : `${value.toFixed(decimals)}${unit}`;
  };

  const change = getMetric(
    'jaeger.fvc_deltarms',
    'RMS decrease',
    isSnapshot
      ? 'Snapshots do not have it, since they only have one iteration'
      : 'How much the RMS has decreased since the previous iteration',
    formatNumber(2, ' μm')
  );
  if (isComplete(state)) {
    // It is not sent in the first iteration, so it can be from a previous loop.
    if (image?.isCopy || change.keyword?.isCopy) change.value = '?';
    else if (!change.keyword || (image && change.keyword.id < image.id)) {
      change.value = '-';
    }
  }

  return [
    getMetric(
      'jaeger.fvc_rms',
      'RMS',
      isSnapshot
        ? 'RMS of the distances between the measured positions of the robots and those that they report'
        : 'RMS of the distances between the assigned robots and their targets',
      formatNumber(2, ' μm')
    ),
    change,
    getMetric(
      'jaeger.fvc_perc_90',
      '90th percentile',
      isSnapshot
        ? 'The distance between the measured and the reported positions of 90% of the robots is less than this'
        : 'The distance to the target of 90% of the robots is less than this',
      formatNumber(1, ' μm')
    ),
    getMetric(
      'jaeger.fvc_percent_reached',
      'On target',
      isSnapshot
        ? 'Robots that are where they report. It is not related to the targets of the configuration'
        : 'Robots that have reached their target',
      formatNumber(1, '%')
    ),
    getMetric(
      'jaeger.fvc_centroid_method',
      'Centroids',
      'The method used to measure the centroids',
      (keyword) => getString(keyword)
    ),
  ];
}
