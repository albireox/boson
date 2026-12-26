/*
 *  @Author: José Sánchez-Gallego (gallegoj@uw.edu)
 *  @Date: 2026-12-24
 *  @Filename: useDeviceCommand.ts
 *  @License: BSD 3-clause (http://www.opensource.org/licenses/BSD-3-Clause)
 */

import React from 'react';
import { sendCommand } from 'renderer/api';

export interface CommandMessages {
  running: string;
  success: string;
  failure: string;
}

/**
 * Sends the commands of a device, never more than one at the same time. The state of
 * the device only changes when the actor reports it.
 */
export default function useDeviceCommand(onMessage: (message: string) => void) {
  const [isRunning, setIsRunning] = React.useState(false);
  const running = React.useRef(false);

  const run = async (command: string, messages: CommandMessages) => {
    if (running.current) return;
    running.current = true;
    setIsRunning(true);
    onMessage(messages.running);

    try {
      const result = await sendCommand(command);
      onMessage(
        result.succeeded
          ? messages.success
          : `${messages.failure}: ${result.error ?? 'Command failed'}`
      );
    } catch (error) {
      onMessage(
        `${messages.failure}: ${error instanceof Error ? error.message : String(error)}`
      );
    } finally {
      running.current = false;
      setIsRunning(false);
    }
  };

  return { isRunning, run };
}

/** The messages of a command that is described with a verb. */
export function getVerbMessages(verb: string): CommandMessages {
  return {
    running: `${verb} running`,
    success: `${verb} finished`,
    failure: `${verb} failed`,
  };
}
