import { useEffect, useRef, useState } from 'react';
import type Command from 'main/tron/command';
import { ConnectionStatus } from 'main/tron/types';
import useConnectionStatus from 'renderer/hooks/useConnectionStatus';

type RunState = 'idle' | 'running' | 'paused' | 'cancelling';

export interface ScriptRun {
  checkpoint: () => Promise<void>;
  command: (text: string) => Promise<Command>;
  wait: (seconds: number) => Promise<void>;
  pause: (message: string) => Promise<void>;
  report: (message: string) => void;
}

export default function useScriptRun() {
  const [status] = useConnectionStatus();
  const connected = Boolean(status & ConnectionStatus.Connected) && Boolean(status & ConnectionStatus.Ready);
  const [state, setState] = useState<RunState>('idle');
  const [message, setMessage] = useState('Ready');
  const [error, setError] = useState(false);
  const active = useRef<{
    state: RunState;
    wake?: () => void;
    stop?: string;
    commandPending?: boolean;
  } | null>(null);

  function changeState(next: RunState) {
    const run = active.current;
    if (!run) return;
    run.state = next;
    setState(next);
    run.wake?.();
  }

  useEffect(() => {
    const run = active.current;
    if (connected || !run) return;
    run.stop = 'Connection lost. Script stopped.';
    run.wake?.();
  }, [connected]);

  async function start(task: (run: ScriptRun) => Promise<void | false>) {
    if (active.current || !connected) return;
    const run: NonNullable<typeof active.current> = { state: 'running' };
    active.current = run;
    setState('running');
    setMessage('Running');
    setError(false);

    function checkStopped() {
      if (run.stop) throw new Error(run.stop);
    }

    async function wakeOnChange(ms?: number) {
      await new Promise<void>((resolve) => {
        run.wake = resolve;
        if (ms !== undefined) {
          const timer = setTimeout(resolve, ms);
          run.wake = () => {
            clearTimeout(timer);
            resolve();
          };
        }
      });
      run.wake = undefined;
    }

    async function checkpoint() {
      checkStopped();
      while (run.state === 'paused') {
        await wakeOnChange();
        checkStopped();
      }
    }

    try {
      const completed = await task({
        checkpoint,
        report: setMessage,
        async command(text) {
          await checkpoint();
          checkStopped();
          run.commandPending = true;
          try {
            const res = await window.electron.tron.send(text, true);
            checkStopped();
            return res;
          } finally {
            run.commandPending = false;
          }
        },
        async wait(seconds) {
          let remaining = seconds * 1000;
          while (remaining > 0) {
            await checkpoint();
            checkStopped();
            const started = performance.now();
            await wakeOnChange(Math.min(remaining, 2_147_483_647));
            remaining -= performance.now() - started;
          }
          await checkpoint();
        },
        async pause(reason) {
          checkStopped();
          setMessage(reason);
          changeState('paused');
          await checkpoint();
        },
      });
      checkStopped();
      if (completed !== false) setMessage('Completed');
    } catch (cause) {
      setMessage(run.stop ?? (cause instanceof Error ? cause.message : String(cause)));
      setError(run.state !== 'cancelling');
    } finally {
      active.current = null;
      setState('idle');
    }
  }

  return {
    connected,
    state,
    message,
    error,
    start,
    togglePause() {
      changeState(state === 'paused' ? 'running' : 'paused');
    },
    cancel() {
      const run = active.current;
      if (!run) return;
      run.stop = 'Cancelled';
      setMessage(run.commandPending ? 'Waiting for the current actor command to finish…' : 'Cancelling…');
      changeState('cancelling');
    },
  };
}
