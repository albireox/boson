/*
 *  @Author: José Sánchez-Gallego (gallegoj@uw.edu)
 *  @Date: 2026-12-24
 *  @Filename: useUpdateStatus.ts
 *  @License: BSD 3-clause (http://www.opensource.org/licenses/BSD-3-Clause)
 */

import React from 'react';
import { type UpdateStatus, watchUpdateStatus } from 'renderer/api';

/** Whether there is an update of boson, or `null` if it is not known yet. */
export default function useUpdateStatus() {
  const [status, setStatus] = React.useState<UpdateStatus | null>(null);

  React.useEffect(() => watchUpdateStatus(setStatus), []);

  return status;
}
