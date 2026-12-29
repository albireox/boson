/*
 *  @Author: José Sánchez-Gallego (gallegoj@uw.edu)
 *  @Date: 2026-12-24
 *  @Filename: loadScript.ts
 *  @License: BSD 3-clause (http://www.opensource.org/licenses/BSD-3-Clause)
 */

import type * as Api from 'boson-script';
import React from 'react';
import * as jsxRuntime from 'react/jsx-runtime';
import type { ScriptInfo } from 'renderer/api';
import { Field, Panel, Value } from 'renderer/components';
import { useKeyword } from 'renderer/hooks';
import {
  getSetting,
  type Settings,
  useSettings,
} from 'renderer/scripts/settings';

const NO_VALUES: readonly unknown[] = [];

/** What the script in a window can import from `boson-script`. */
function createApi(label: string, settings: Settings): typeof Api {
  return {
    defineScript: (script) => script,
    useKeyword: (name) => useKeyword(name)?.values ?? NO_VALUES,
    useSetting: (name) => getSetting(useSettings(label, settings), name),
    Field,
    Panel,
    Value,
  };
}

declare global {
  interface Window {
    /** What the scripts import. See `packages/boson-script/README.md`. */
    bosonHost?: unknown;
    /** Defined by the script. */
    bosonScript?: { default?: unknown };
  }
}

function isScript(value: unknown): value is Api.Script {
  return (
    typeof value === 'object' &&
    value !== null &&
    'run' in value &&
    typeof value.run === 'function'
  );
}

/** Loads the script of this window. There is only one, so call it only once. */
export default async function loadScript(
  label: string,
  { url, settings }: ScriptInfo
): Promise<Api.Script> {
  const api = createApi(label, settings);
  window.bosonHost = { react: React, jsxRuntime, api };

  let problem = '';
  const handleError = ({ message }: ErrorEvent) => {
    problem = message;
  };
  window.addEventListener('error', handleError);
  try {
    await new Promise<void>((resolve, reject) => {
      const element = document.createElement('script');
      element.src = url;
      // Otherwise the errors do not have a message.
      element.crossOrigin = 'anonymous';
      element.onload = () => resolve();
      element.onerror = () => reject(new Error('index.js is not available'));
      document.head.append(element);
    });
  } finally {
    window.removeEventListener('error', handleError);
  }

  if (problem) throw new Error(problem);
  const script = window.bosonScript?.default;
  if (!isScript(script)) {
    throw new Error('index.js does not export a script by default');
  }
  return script;
}
