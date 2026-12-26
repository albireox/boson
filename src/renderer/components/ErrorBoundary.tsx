/*
 *  @Author: José Sánchez-Gallego (gallegoj@uw.edu)
 *  @Date: 2026-12-24
 *  @Filename: ErrorBoundary.tsx
 *  @License: BSD 3-clause (http://www.opensource.org/licenses/BSD-3-Clause)
 */

import { Alert, Box, Button } from '@mui/material';
import React from 'react';

interface ErrorBoundaryProps {
  children: React.ReactNode;
}

/** Shows the error if the window fails, instead of leaving it empty. */
export default class ErrorBoundary extends React.Component<
  ErrorBoundaryProps,
  { error: unknown }
> {
  state = { error: null };

  static getDerivedStateFromError(error: unknown) {
    return { error: error ?? 'Unknown error' };
  }

  render() {
    const { error } = this.state;
    if (error === null) return this.props.children;

    return (
      <Box sx={{ p: 3, pt: 6 }}>
        <Alert
          severity='error'
          action={
            <Button size='small' onClick={() => window.location.reload()}>
              Reload
            </Button>
          }
        >
          This window failed: {String(error)}
        </Alert>
      </Box>
    );
  }
}
