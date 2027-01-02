/*
 *  @Author: José Sánchez-Gallego (gallegoj@uw.edu)
 *  @Date: 2026-12-25
 *  @Filename: files.test.ts
 *  @License: BSD 3-clause (http://www.opensource.org/licenses/BSD-3-Clause)
 */

import { expect, it } from 'vite-plus/test';
import type { Keyword } from 'renderer/api';
import { getImageLabel, getImagePath, isMissing } from './files';

function bundle(...values: string[]): Keyword {
  return {
    id: 1,
    date: 1,
    name: 'fliswarm.filename_bundle',
    values,
    commander: null,
    code: 'i',
  };
}

const GFA1 = '/data/gcam/1/gimg-gfa1n-0042.fits';

it('labels the images with the camera and the number', () => {
  expect(getImageLabel(GFA1)).toBe('GFA1n: 0042');
  expect(getImageLabel('/data/fcam/1/fimg-fvc1s-0005.fits')).toBe(
    'FVC1s: 0005'
  );
  expect(getImageLabel('/data/fcam/1/proc-fimg-fvc1s-0005.fits')).toBe(
    'FVC1s: 0005 (processed)'
  );
  expect(getImageLabel('/data/image.fits')).toBeUndefined();
  expect(getImageLabel(null)).toBeUndefined();
});

it('finds the cameras that are not in the last exposure', () => {
  expect(getImagePath(bundle(GFA1), 'gfa1')).toBe(GFA1);
  expect(isMissing(bundle(GFA1), 'gfa1')).toBe(false);
  expect(isMissing(bundle(GFA1), 'gfa2')).toBe(true);
  // It is not an exposure of the guide cameras.
  expect(isMissing(bundle('/data/fcam/1/fimg-fvc1n-0042.fits'), 'gfa2')).toBe(
    false
  );
  expect(isMissing(undefined, 'gfa2')).toBe(false);
});
