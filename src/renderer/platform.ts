/*
 *  @Author: José Sánchez-Gallego
 *  @Date: 2026-12-23
 *  @Filename: platform.ts
 *  @License: BSD 3-clause (http://www.opensource.org/licenses/BSD-3-Clause)
 */

/** In macOS there is no title bar and the window buttons are over the content. */
export const isMac = navigator.userAgent.includes('Mac');
