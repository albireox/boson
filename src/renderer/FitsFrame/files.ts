/*
 *  @Author: José Sánchez-Gallego (gallegoj@uw.edu)
 *  @Date: 2026-12-24
 *  @Filename: files.ts
 *  @License: BSD 3-clause (http://www.opensource.org/licenses/BSD-3-Clause)
 */

import type { Keyword } from 'renderer/api';
import { getStrings } from 'renderer/keywords';

/**
 * The path of the last image of a camera, from `fliswarm.filename_bundle`, which has the
 * images of all the cameras in an exposure.
 */
export function getImagePath(bundle: Keyword | undefined, camera: string) {
  return getStrings(bundle).find((path) => path.includes(camera)) ?? null;
}

/** Whether a guide camera is not in the last exposure, although others are. */
export function isMissing(bundle: Keyword | undefined, camera: string) {
  return (
    getImagePath(bundle, camera) === null &&
    getImagePath(bundle, 'gfa') !== null
  );
}

/** The name of a camera to show in the interface. For example, GFA2n for gfa2n. */
export function getCameraLabel(camera: string) {
  return camera.replace(/gfa|fvc/, (name) => name.toUpperCase());
}

/** Text for an image, with the camera and the number of the image. */
export function getImageLabel(path: string | null) {
  const name = path?.split('/').at(-1) ?? '';
  const parts = name.replace(/^proc-/, '').split('-');
  if (parts.length < 2) return undefined;
  const label = `${getCameraLabel(parts[1])}: ${parts.at(-1)?.split('.')[0]}`;
  return name.startsWith('proc-') ? `${label} (processed)` : label;
}

/** The path of the smaller version of an image, which is the one to show. */
export function getSnapshotPath(path: string) {
  return path.replace('.fits', '-snap.fits');
}
