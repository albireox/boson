/*
 *  @Author: José Sánchez-Gallego (gallegoj@uw.edu)
 *  @Date: 2026-12-24
 *  @Filename: ChangeNotice.tsx
 *  @License: BSD 3-clause (http://www.opensource.org/licenses/BSD-3-Clause)
 */

import { Alert, Snackbar } from '@mui/material';

/** Confirms that a running macro was changed. */
export default function ChangeNotice(props: {
  /** `null` if there is nothing to show. */
  text: string | null;
  onClose: () => void;
}) {
  const { text, onClose } = props;

  return (
    <Snackbar open={text !== null} autoHideDuration={3000} onClose={onClose}>
      <Alert severity='info'>{text}</Alert>
    </Snackbar>
  );
}
