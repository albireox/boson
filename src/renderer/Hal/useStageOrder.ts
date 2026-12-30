/*
 *  @Author: José Sánchez-Gallego (gallegoj@uw.edu)
 *  @Date: 2026-12-29
 *  @Filename: useStageOrder.ts
 *  @License: BSD 3-clause (http://www.opensource.org/licenses/BSD-3-Clause)
 */

import React from 'react';
import { getConfigurationId } from 'renderer/fpsStatus';
import { useKeywordListener, useStageStatus } from 'renderer/hooks';
import type { MacroName } from './macros';
import { getReportedOrder } from './stages';

/**
 * The order of the stages in the last run of a macro, until another configuration is loaded.
 * Undefined if it is not known. HAL does not report it before the macro starts, see
 * https://github.com/sdss/HAL/issues/78.
 */
export default function useStageOrder(macro: MacroName) {
  const status = useStageStatus(macro);
  const [order, setOrder] = React.useState<string[]>();

  const [seen, setSeen] = React.useState(status);
  if (status !== seen) {
    setSeen(status);
    const reported = getReportedOrder(status);
    if (reported) setOrder(reported);
  }

  const configuration = React.useRef<number>(undefined);
  useKeywordListener(['jaeger.configuration_loaded'], (keyword) => {
    const id = getConfigurationId(keyword);
    const last = configuration.current;
    configuration.current = id;
    // jaeger also sends it when the configuration does not change.
    if (last !== undefined && id !== last) setOrder(undefined);
  });

  return order;
}
