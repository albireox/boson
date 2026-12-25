/*
 *  @Author: José Sánchez-Gallego (gallegoj@uw.edu)
 *  @Date: 2026-12-24
 *  @Filename: WindowTitle.tsx
 *  @License: BSD 3-clause (http://www.opensource.org/licenses/BSD-3-Clause)
 */

import { type SxProps, type Theme, Typography } from '@mui/material';

export interface WindowTitleProps {
  children: React.ReactNode;
  /** Use `span` inside a button, which cannot have a heading. */
  component?: 'h1' | 'span';
  sx?: SxProps<Theme>;
}

/** The title of a window, in its `BosonHeader`. It has the same style in all of them. */
export default function WindowTitle(props: WindowTitleProps) {
  const { children, component = 'h1', sx } = props;

  return (
    <Typography variant='h3' component={component} noWrap sx={sx}>
      {children}
    </Typography>
  );
}
