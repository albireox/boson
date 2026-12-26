/*
 *  @Author: José Sánchez-Gallego (gallegoj@uw.edu)
 *  @Date: 2026-12-24
 *  @Filename: index.ts
 *  @License: BSD 3-clause (http://www.opensource.org/licenses/BSD-3-Clause)
 */

export { COLORMAPS, type ColormapName, getColor } from './colormaps';
export {
  default as FitsViewer,
  type FitsViewerOptions,
  type Pixel,
  type Settings,
} from './FitsViewer';
export { default as Header, type Card, type HeaderValue } from './Header';
export { getLimits, type Limits, LIMITS, type LimitsName } from './limits';
export { default as readFits, type Extension } from './readFits';
export { default as readImage, type FitsImage, type Pixels } from './readImage';
export { type ScaleName, SCALES } from './scales';
