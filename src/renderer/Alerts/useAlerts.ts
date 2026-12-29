/*
 *  @Author: José Sánchez-Gallego (gallegoj@uw.edu)
 *  @Date: 2026-12-29
 *  @Filename: useAlerts.ts
 *  @License: BSD 3-clause (http://www.opensource.org/licenses/BSD-3-Clause)
 */

import React from 'react';
import { useKeywordListener } from 'renderer/hooks';
import { type Alerts, NO_ALERTS, updateAlerts } from './model';

/** The active alerts, including those that are disabled. */
export default function useAlerts(): Alerts {
  const [state, dispatch] = React.useReducer(updateAlerts, NO_ALERTS);
  // Several alerts arrive together, and all of them matter.
  useKeywordListener(['alerts.activeAlerts', 'alerts.alert'], dispatch);
  return state.alerts;
}
