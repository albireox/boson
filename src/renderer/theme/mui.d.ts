/*
 *  @Author: José Sánchez-Gallego (gallegoj@uw.edu)
 *  @Date: 2026-12-24
 *  @Filename: mui.d.ts
 *  @License: BSD 3-clause (http://www.opensource.org/licenses/BSD-3-Clause)
 */

import '@mui/material/styles';

declare module '@mui/material/styles' {
  interface TypographyVariants {
    /** For labels, buttons, values, and the log. */
    fontFamilyMono: string;
    /** For titles. */
    fontFamilyTitle: string;
  }

  interface TypographyVariantsOptions {
    fontFamilyMono?: string;
    fontFamilyTitle?: string;
  }
}
