/*
 *  @Author: José Sánchez-Gallego (gallegoj@uw.edu)
 *  @Date: 2026-12-24
 *  @Filename: CountNotice.tsx
 *  @License: BSD 3-clause (http://www.opensource.org/licenses/BSD-3-Clause)
 */

import { Alert, Snackbar } from '@mui/material';

/** Confirms that the count of a running macro was changed. */
export default function CountNotice(props: {
  count: string | null;
  onClose: () => void;
}) {
  const { count, onClose } = props;

  return (
    <Snackbar open={count !== null} autoHideDuration={3000} onClose={onClose}>
      <Alert severity='info'>Expose count is now {count}</Alert>
    </Snackbar>
  );
}
