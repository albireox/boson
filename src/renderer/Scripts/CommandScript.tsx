import { Alert, Button, Stack, TextField, Typography } from '@mui/material';
import { useEffect, useRef, useState } from 'react';
import { unixSecondsToTAI } from 'renderer/Status/StatusParts/timeFuncs';
import parseCommandSteps from './commandSteps';
import ScriptWindow from './ScriptWindow';
import useScriptRun from './useScriptRun';

export default function CommandScript({ loop = false }: { loop?: boolean }) {
  const runner = useScriptRun();
  const [source, setSource] = useState('');
  const [path, setPath] = useState('');
  const [fileError, setFileError] = useState('');
  const [fileBusy, setFileBusy] = useState(false);
  const [repeat, setRepeat] = useState('1');
  const [line, setLine] = useState<number>();
  const [log, setLog] = useState<string[]>([]);
  const editor = useRef<HTMLTextAreaElement>(null);
  const logView = useRef<HTMLPreElement>(null);
  const active = runner.state !== 'idle';
  const count = Number(repeat);
  const validRepeat = Number.isInteger(count) && count >= 1 && count <= 100;

  useEffect(() => {
    if (!editor.current) return;
    if (line === undefined) {
      const end = editor.current.selectionEnd;
      editor.current.setSelectionRange(end, end);
      return;
    }
    const lines = source.split('\n');
    const offset = lines.slice(0, line - 1).reduce((sum, text) => sum + text.length + 1, 0);
    editor.current.setSelectionRange(offset, offset + lines[line - 1].length);
    const lineHeight = parseFloat(getComputedStyle(editor.current).lineHeight);
    editor.current.scrollTop = Math.max(0, (line - 3) * lineHeight);
  }, [line, source]);

  useEffect(() => {
    if (logView.current) logView.current.scrollTop = logView.current.scrollHeight;
  }, [log]);

  async function fileAction(action: 'open' | 'save' | 'saveAs') {
    setFileBusy(true);
    setFileError('');
    try {
      if (action === 'open') {
        const file = await window.electron.scripts.open('commands');
        if (file) {
          setSource(file.text.replace(/\r\n?/g, '\n'));
          setPath(file.path);
          setLine(undefined);
        }
      } else {
        const saved = await window.electron.scripts.saveCommands(source, !path || action === 'saveAs');
        if (saved) setPath(saved);
      }
    } catch (cause) {
      setFileError(cause instanceof Error ? cause.message : String(cause));
    } finally {
      setFileBusy(false);
    }
  }

  function start() {
    void runner.start(async (run) => {
      setLine(undefined);
      const steps = parseCommandSteps(source);
      if (!steps.length) throw new Error('Enter at least one command.');
      const cycles = loop ? count : 1;
      if (loop) setLog((lines) => [...lines, 'Start of loop']);
      try {
        for (let cycle = 1; cycle <= cycles; cycle += 1) {
          await run.checkpoint();
          if (loop) {
            const time = unixSecondsToTAI(Date.now() / 1000).slice(11);
            setLog((lines) => [...lines, `Cycle ${cycle} of ${cycles} · ${time} TAI`]);
          }
          for (const step of steps) {
            await run.checkpoint();
            setLine(step.line);
            run.report(`Line ${step.line} · ${step.text}`);
            if (loop) setLog((lines) => [...lines, step.text]);
            if (step.seconds === undefined) await run.command(step.text);
            else await run.wait(step.seconds);
          }
        }
        await run.checkpoint();
        setLine(undefined);
      } finally {
        if (loop) setLog((lines) => [...lines, 'End of loop']);
      }
    });
  }

  return (
    <ScriptWindow
      title={loop ? 'Loop Commands' : 'Run Commands'}
      runner={runner}
      start={start}
      startDisabled={fileBusy || !source.trim() || (loop && !validRepeat)}
    >
      {loop ? (
        <TextField
          size='small'
          label='Repeats'
          type='number'
          value={repeat}
          onChange={(event) => setRepeat(event.target.value)}
          disabled={active}
          error={!validRepeat}
          helperText={!validRepeat ? 'Enter a whole number from 1 to 100.' : undefined}
          slotProps={{ htmlInput: { min: 1, max: 100 } }}
          sx={{ alignSelf: 'flex-start', width: 180 }}
        />
      ) : (
        <Stack spacing={1}>
          <Stack direction='row' spacing={1}>
            <Button variant='outlined' disabled={active || fileBusy} onClick={() => void fileAction('open')}>Open…</Button>
            <Button disabled={active || fileBusy} onClick={() => void fileAction('save')}>Save</Button>
            <Button disabled={active || fileBusy} onClick={() => void fileAction('saveAs')}>Save As…</Button>
          </Stack>
          {path && <Typography variant='body2' title={path} noWrap sx={{ userSelect: 'text' }}>{path}</Typography>}
        </Stack>
      )}
      {fileError && <Alert severity='error'>{fileError}</Alert>}
      <TextField
        label={loop ? 'Commands to repeat' : 'Commands'}
        multiline
        rows={loop ? 6 : 12}
        value={source}
        inputRef={editor}
        onChange={(event) => {
          setLine(undefined);
          setSource(event.target.value);
        }}
        helperText='Enter one actor command per line. Use tui wait <seconds> to insert a delay.'
        slotProps={{ input: { readOnly: active || fileBusy }, htmlInput: { spellCheck: false, wrap: 'off' } }}
        sx={{ '& textarea': { fontFamily: 'monospace', overflowX: 'auto' } }}
      />
      {loop && (
        <Stack spacing={0.5} sx={{ flex: 1, minHeight: 120 }}>
          <Typography component='h2' variant='subtitle2'>Log</Typography>
          <Typography
            component='pre'
            ref={logView}
            aria-label='Loop log'
            sx={{ flex: 1, m: 0, p: 1, bgcolor: 'background.paper', overflow: 'auto', fontFamily: 'monospace', userSelect: 'text' }}
          >
            {log.join('\n')}
          </Typography>
        </Stack>
      )}
    </ScriptWindow>
  );
}
