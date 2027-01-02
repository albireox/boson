/*
 *  @Author: José Sánchez-Gallego (gallegoj@uw.edu)
 *  @Date: 2027-01-01
 *  @Filename: loadImage.test.ts
 *  @License: BSD 3-clause (http://www.opensource.org/licenses/BSD-3-Clause)
 */

import { afterEach, beforeEach, expect, it, vi } from 'vite-plus/test';
import loadImage, { type ImageSource } from './loadImage';

const MISSING = 'failed to get http://a/proc: 404 Not Found';

/** Loads an image whose processed version fails with these errors before it is valid. */
async function load(errors: string[], options: Partial<ImageSource> = {}) {
  const shown: string[] = [];
  let attempts = 0;
  const loading = loadImage({
    path: 'raw',
    processedPath: 'proc',
    isShown: false,
    isActive: () => true,
    show: (path) => {
      if (path === 'proc') {
        const error = errors[attempts];
        attempts += 1;
        if (error) return Promise.reject(new Error(error));
      }
      shown.push(path);
      return Promise.resolve();
    },
    ...options,
  });
  await vi.runAllTimersAsync();
  await loading;
  return { shown, attempts };
}

beforeEach(() => {
  vi.useFakeTimers();
});
afterEach(() => {
  vi.useRealTimers();
});

it('only downloads the processed image if it exists', async () => {
  expect((await load([])).shown).toEqual(['proc']);
  const raw = await load([], { processedPath: undefined });
  expect(raw.shown).toEqual(['raw']);
});

it('shows the image until the processed one is complete', async () => {
  const errors = [MISSING, MISSING, 'The FITS file is not complete'];
  expect((await load(errors)).shown).toEqual(['raw', 'proc']);
  expect((await load(errors, { isShown: true })).shown).toEqual(['proc']);
});

it('stops trying at some point', async () => {
  const missing = await load(Array(50).fill(MISSING));
  expect(missing).toEqual({ shown: ['raw'], attempts: 10 });
  const invalid = await load(Array(50).fill('not valid'));
  expect(invalid).toEqual({ shown: ['raw'], attempts: 3 });
  const other = await load([MISSING], { isActive: () => false });
  expect(other).toEqual({ shown: [], attempts: 1 });
});

it('fails if there are no images', async () => {
  const show = () => Promise.reject(new Error(MISSING));
  const options = { path: 'raw', isShown: false, isActive: () => true };
  const loading = loadImage({ ...options, processedPath: 'proc', show });
  await expect(loading).rejects.toThrow('404');
});
