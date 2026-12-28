/*
 *  @Author: José Sánchez-Gallego (gallegoj@uw.edu)
 *  @Date: 2026-12-24
 *  @Filename: mui.d.ts
 *  @License: BSD 3-clause (http://www.opensource.org/licenses/BSD-3-Clause)
 */

import '@mui/material/styles';
import '@mui/material/Typography';
import type { CSSProperties } from 'react';

declare module '@mui/material/styles' {
  interface Palette {
    /** See `Colors`. */
    reading: { main: string };
    redCamera: { main: string };
    blueCamera: { main: string };
    guideCameras: string[];
    ownMessage: { main: string; contrastText: string };
  }

  interface PaletteOptions {
    reading: { main: string };
    redCamera: { main: string };
    blueCamera: { main: string };
    guideCameras: string[];
    ownMessage: { main: string; contrastText: string };
  }

  interface TypographyVariants {
    /** For buttons, values, and the log. */
    fontFamilyMono: string;
    /** For the values sent by the actors. */
    value: CSSProperties;
  }

  interface TypographyVariantsOptions {
    fontFamilyMono?: string;
    value?: CSSProperties;
  }
}

declare module '@mui/material/Typography' {
  interface TypographyPropsVariantOverrides {
    value: true;
  }
}
