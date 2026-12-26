/*
 *  @Author: José Sánchez-Gallego (gallegoj@uw.edu)
 *  @Date: 2026-12-24
 *  @Filename: view.test.ts
 *  @License: BSD 3-clause (http://www.opensource.org/licenses/BSD-3-Clause)
 */

import { FULL_VIEW } from 'renderer/panZoom';
import { expect, it } from 'vite-plus/test';
import { getViewBox } from './view';

it('gets the view box', () => {
  expect(getViewBox(FULL_VIEW, 100)).toBe('-100 -100 200 200');
  const view = { center: { x: 0.25, y: -0.25 }, zoom: 2 };
  expect(getViewBox(view, 100)).toBe('0 -100 100 100');
});
