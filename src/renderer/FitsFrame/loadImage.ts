/*
 *  @Author: José Sánchez-Gallego (gallegoj@uw.edu)
 *  @Date: 2027-01-01
 *  @Filename: loadImage.ts
 *  @License: BSD 3-clause (http://www.opensource.org/licenses/BSD-3-Clause)
 */

import { isFileMissing } from 'renderer/api';

export interface ImageSource {
  path: string;
  /** A processed version of the image, if there is or will be one. */
  processedPath?: string;
  /** Whether the image in `path` is already visible. */
  isShown: boolean;
  /** Downloads and shows an image. */
  show: (path: string) => Promise<void>;
  /** Whether the image is still needed. */
  isActive: () => boolean;
}

/** The actor may write the processed image some seconds later. */
export const RETRY_INTERVAL = 3000;
const MAX_ATTEMPTS = 10;
/** The file may not be complete yet, but do not download many times one that is not valid. */
const MAX_FAILURES = 3;

/**
 * Shows the processed version of an image or, until there is one, the image itself. It only
 * fails if neither of them can be shown.
 */
export default async function loadImage(source: ImageSource) {
  const { path, processedPath, show, isActive } = source;
  let { isShown } = source;
  if (processedPath === undefined) {
    if (!isShown) await show(path);
    return;
  }

  let failures = 0;
  for (let attempt = 0; attempt < MAX_ATTEMPTS; attempt += 1) {
    try {
      await show(processedPath);
      return;
    } catch (error) {
      if (!isFileMissing(error)) failures += 1;
    }
    if (isActive() && !isShown) {
      await show(path);
      isShown = true;
    }
    if (failures >= MAX_FAILURES) return;
    await new Promise((resolve) => setTimeout(resolve, RETRY_INTERVAL));
    if (!isActive()) return;
  }
}
