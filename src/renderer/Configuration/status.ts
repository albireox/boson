/*
 *  @Author: José Sánchez-Gallego (gallegoj@uw.edu)
 *  @Date: 2026-12-25
 *  @Filename: status.ts
 *  @License: BSD 3-clause (http://www.opensource.org/licenses/BSD-3-Clause)
 */

// jaeger does not say when a configuration stops being loaded, for example if it restarts,
// so the last one that it sent may not be the one that it has.

import type { Keyword } from 'renderer/api';
import { getConfigurationId } from 'renderer/fpsStatus';
import { getString } from 'renderer/keywords';
import { getIdFromPath } from './files';

export interface StatusOptions {
  /** As in `getLoadedId`. */
  id: number | null | undefined;
  loaded: Keyword | undefined;
  file: Keyword | undefined;
  isConnected: boolean;
  isCurrent: (keyword: Keyword | undefined) => boolean;
  /** Why jaeger failed the last command to describe it, if it did. */
  failure: string | null;
}

export interface Notice {
  severity: 'info' | 'warning' | 'error';
  title: string;
  text: string;
}

/** Whether the configuration may be the one loaded now, and what to say if it is not sure. */
export function getStatus(options: StatusOptions): {
  isActive: boolean;
  notice: Notice | null;
} {
  const { id, loaded, file, isConnected, isCurrent, failure } = options;
  const isKnown = typeof id === 'number';

  if (isConnected && failure !== null) {
    const text = isKnown
      ? `${failure} Configuration ${id} may not be loaded any more.`
      : failure;
    return {
      isActive: false,
      notice: {
        severity: 'error',
        title: 'jaeger could not describe the configuration',
        text,
      },
    };
  }
  // There is nothing to show.
  if (!isKnown) return { isActive: false, notice: null };

  if (!isConnected) {
    return {
      isActive: false,
      notice: {
        severity: 'warning',
        title: 'Not connected',
        text: `Configuration ${id} is the last one known, and may not be loaded any more.`,
      },
    };
  }

  // Only those that are about this configuration.
  const current = [
    getConfigurationId(loaded) === id ? loaded : undefined,
    getIdFromPath(getString(file)) === id ? file : undefined,
  ].filter(isCurrent);
  if (current.some((keyword) => !keyword?.isCopy)) {
    return { isActive: true, notice: null };
  }

  const isCopy = current.length > 0;
  return {
    isActive: isCopy,
    notice: {
      // The hub still has it as the last one, but does not know if jaeger does.
      severity: isCopy ? 'info' : 'warning',
      title: isCopy ? 'Not confirmed by jaeger' : 'Old configuration',
      text: `Configuration ${id} was loaded before boson connected, and may not be loaded any more. Update it to check.`,
    },
  };
}

/** The errors of jaeger do not always end in a full stop. */
export function formatFailure(error: string | null) {
  const text = error?.trim() || 'The command failed';
  return /[.!?]$/.test(text) ? text : `${text}.`;
}
