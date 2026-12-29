/*
 *  @Author: José Sánchez-Gallego (gallegoj@uw.edu)
 *  @Date: 2026-12-29
 *  @Filename: WebLink.tsx
 *  @License: BSD 3-clause (http://www.opensource.org/licenses/BSD-3-Clause)
 */

import { Link } from '@mui/material';
import type React from 'react';
import { openLink } from 'renderer/api';
import { useFeedback } from 'renderer/hooks';

interface WebLinkProps {
  url: string;
  children: React.ReactNode;
}

/**
 * A link to a web page, which is opened in the browser. It is not an `<a>`, so that the
 * page can never be opened in the window.
 */
export default function WebLink({ url, children }: WebLinkProps) {
  const { showError } = useFeedback();
  const open = () => openLink(url).catch(showError);

  return (
    <Link
      component='span'
      role='link'
      tabIndex={0}
      color='inherit'
      underline='always'
      onClick={open}
      onKeyDown={(event) => event.key === 'Enter' && void open()}
      sx={{ cursor: 'pointer' }}
    >
      {children}
    </Link>
  );
}
