/*
 *  @Author: José Sánchez-Gallego (gallegoj@uw.edu)
 *  @Date: 2026-12-25
 *  @Filename: useAllKeywords.ts
 *  @License: BSD 3-clause (http://www.opensource.org/licenses/BSD-3-Clause)
 */

import React from 'react';
import { getKeywordChanges } from 'renderer/api';
import { applyChanges, type Rows } from './rows';

const INTERVAL = 1000;

/**
 * The last values of all the keywords, updated once per second. They are not watched, as
 * in the other windows, because the changes would be sent to all of them.
 */
export default function useAllKeywords() {
  const [rows, setRows] = React.useState<Rows>(() => new Map());

  React.useEffect(() => {
    let isActive = true;
    let timer: number | undefined;
    let lastId = 0;

    const update = async () => {
      try {
        const changes = await getKeywordChanges(lastId);
        if (!isActive) return;
        lastId = changes.lastId;
        setRows((current) => applyChanges(current, changes));
      } catch (error) {
        console.error(error);
      }
      if (isActive) timer = window.setTimeout(() => void update(), INTERVAL);
    };

    void update();
    return () => {
      isActive = false;
      window.clearTimeout(timer);
    };
  }, []);

  return rows;
}
