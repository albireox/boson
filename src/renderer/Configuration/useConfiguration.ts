/*
 *  @Author: José Sánchez-Gallego (gallegoj@uw.edu)
 *  @Date: 2026-12-25
 *  @Filename: useConfiguration.ts
 *  @License: BSD 3-clause (http://www.opensource.org/licenses/BSD-3-Clause)
 */

import React from 'react';
import {
  type CommandResult,
  fetchFile,
  isFileMissing,
  sendCommand,
} from 'renderer/api';
import {
  useConnectionStatus,
  useIsCurrent,
  useKeywords,
  useObservatory,
} from 'renderer/hooks';
import { getString } from 'renderer/keywords';
import { type ConfigurationData, parseConfiguration } from './fibres';
import { getLoadedId, getPaths, SAVE_COMMAND } from './files';

interface Result {
  id: number;
  state: 'loading' | 'saving' | 'ready' | 'failed';
  data?: ConfigurationData;
  error?: string;
}

async function fetchConfiguration(id: number, paths: readonly string[]) {
  for (const path of paths) {
    try {
      const text = new TextDecoder().decode(await fetchFile(path));
      const data = parseConfiguration(text);
      if (data.id === id) return data;
    } catch (error) {
      if (!isFileMissing(error)) throw error;
    }
  }
  return null;
}

/**
 * The configuration that is loaded. If it does not have a file it asks jaeger to create it,
 * only once for each configuration. `id` is `undefined` if it is not known, and `null` if
 * the configuration is not in the database.
 */
export default function useConfiguration() {
  const {
    'jaeger.configuration_loaded': loaded,
    'jaeger.configuration_json_file': file,
  } = useKeywords([
    'jaeger.configuration_loaded',
    'jaeger.configuration_json_file',
  ]);
  const observatory = useObservatory();
  const isCurrent = useIsCurrent();
  const isConnected = useConnectionStatus()?.state === 'connected';

  const id = getLoadedId(loaded, file);
  const path = getString(file);
  // With an old value jaeger may have other configuration now, or none.
  const canSave = isCurrent(loaded);

  const [result, setResult] = React.useState<Result | null>(null);
  const requests = React.useRef(new Map<number, Promise<CommandResult>>());

  React.useEffect(() => {
    if (typeof id !== 'number' || !isConnected) return undefined;

    let active = true;
    const update = (next: Omit<Result, 'id'>) => {
      if (!active) return;
      // Keep showing the previous values while the file is updated.
      setResult((last) => ({
        id,
        data: last?.id === id ? last.data : undefined,
        ...next,
      }));
    };
    const load = () =>
      fetchConfiguration(id, getPaths(id, path, observatory, Date.now()));

    const save = async () => {
      // It can already be running, if something changed in the meantime.
      let request = requests.current.get(id);
      if (!request) {
        request = sendCommand(SAVE_COMMAND, { internal: true });
        requests.current.set(id, request);
      }
      try {
        return await request;
      } catch (error) {
        // It was not sent.
        requests.current.delete(id);
        throw error;
      }
    };

    const run = async () => {
      update({ state: 'loading' });
      let data = await load();
      let reason: string | null = null;
      if (!data && active && canSave) {
        update({ state: 'saving' });
        reason = (await save()).error;
        // Also if it failed, since other boson can have created it at the same time.
        if (active) data = await load();
      }
      if (data) update({ state: 'ready', data });
      else {
        update({
          state: 'failed',
          error:
            reason ??
            `jaeger has not created the file of configuration ${id}. It needs a version with the command "${SAVE_COMMAND}".`,
        });
      }
    };
    run().catch((error: unknown) =>
      update({
        state: 'failed',
        error: error instanceof Error ? error.message : String(error),
      })
    );

    return () => {
      active = false;
    };
    // The path is the same each time that the file is updated, but not the keyword.
  }, [id, path, file?.id, observatory, isConnected, canSave]);

  const current = result?.id === id ? result : null;
  return { id, loaded, isCurrent: canSave || isCurrent(file), result: current };
}
