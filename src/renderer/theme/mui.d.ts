/*
 *  @Author: José Sánchez-Gallego (gallegoj@uw.edu)
 *  @Date: 2026-12-24
 *  @Filename: mui.d.ts
 *  @License: BSD 3-clause (http://www.opensource.org/licenses/BSD-3-Clause)
 */

import '@mui/material/styles';

declare module '@mui/material/styles' {
  interface Palette {
    /** See `Colors`. */
    reading: { main: string };
  }

  interface PaletteOptions {
    reading: { main: string };
  }

  interface TypographyVariants {
    /** For buttons, values, and the log. */
    fontFamilyMono: string;
  }

  interface TypographyVariantsOptions {
    fontFamilyMono?: string;
  }
}
