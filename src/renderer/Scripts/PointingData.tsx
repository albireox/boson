import {
  Alert,
  Box,
  Button,
  Checkbox,
  FormControlLabel,
  MenuItem,
  Stack,
  TextField,
  Tooltip,
  Typography,
} from '@mui/material';
import { useRef, useState } from 'react';
import { useStore } from 'renderer/hooks';
import PointingGrid from './PointingGrid';
import { measureStar, parseGrid, pointingHeader, readInstrument } from './pointing';
import type { PointingOptions, StarState } from './pointing';
import ScriptWindow from './ScriptWindow';
import useScriptRun from './useScriptRun';
import usePointingKeywords from './usePointingKeywords';

type GridFile = { name: string; text: string };

const fields = [
  { key: 'minMag', label: 'Min Mag', initial: '4.0', help: 'Minimum magnitude of the reference star (brightest allowed).' },
  { key: 'exposures', label: 'Num Exp', initial: '1', min: 1, step: 1, help: 'Number of exposures and pointing corrections per star. Only the last measurement is saved.' },
  { key: 'maxMag', label: 'Max Mag', initial: '6.0', help: 'Maximum magnitude of the reference star (faintest allowed).' },
  { key: 'exposureTime', label: 'Exp Time (s)', initial: '5.0', min: 0, help: 'Guider exposure time in seconds.' },
  { key: 'settlingTime', label: 'Settling Time (s)', initial: '2.0', min: 0, help: 'Seconds to wait after each slew before exposing.' },
] as const;

function starNumbers(text: string, size: number) {
  const tokens = text.trim() ? text.trim().split(/\s+/) : [];
  if (tokens.some((token) => !/^\d+$/.test(token) || Number(token) > size)) {
    return null;
  }
  return new Set(tokens.map(Number).filter((star) => star > 0));
}

function formatStars(stars: Set<number>) {
  return [...stars].sort((a, b) => a - b).join(' ');
}

export default function PointingData() {
  const [observatory] = useStore<string>('connection.observatory');
  const [simulation, setSimulation] = useState(false);
  const runner = useScriptRun(simulation);
  const model = usePointingKeywords();
  const [available, setAvailable] = useState<GridFile[]>([]);
  const [gridWarnings, setGridWarnings] = useState<string[]>([]);
  const [customGrid, setCustomGrid] = useState<GridFile>();
  const [grid, setGrid] = useState<{ name: string } & ReturnType<typeof parseGrid>>();
  const grids = new Map(available.map(({ name, text }) => [name, text]));
  if (customGrid) grids.set(customGrid.name, customGrid.text);
  const [gridBusy, setGridBusy] = useState(false);
  const [gridError, setGridError] = useState('');
  const [warning, setWarning] = useState('');
  const points = grid?.points ?? [];
  const active = runner.state !== 'idle';
  const paused = runner.state === 'paused';
  const [fieldsByKey, setFieldsByKey] = useState<Record<string, string>>(
    Object.fromEntries(fields.map(({ key, initial }) => [key, initial]))
  );
  const [rotation, setRotation] = useState('Object');
  const [attended, setAttended] = useState(true);
  const [skip, setSkip] = useState('');
  const [retry, setRetry] = useState('');
  const [missing, setMissing] = useState('');
  const [states, setStates] = useState<Partial<Record<number, StarState>>>({});
  const [currentStar, setCurrentStar] = useState<number>();
  const [dataPath, setDataPath] = useState('');
  const [dataId, setDataId] = useState('');
  const skipList = useRef(new Set<number>());
  const retryList = useRef(new Set<number>());
  const missingList = useRef(new Set<number>());
  const attendedRef = useRef(true);
  const options = useRef<PointingOptions | null>(null);
  const { minMag, maxMag, exposures, exposureTime, settlingTime } = fieldsByKey;
  const valid = fields.every(({ key }) =>
    fieldsByKey[key].trim() !== '' && Number.isFinite(Number(fieldsByKey[key]))
  ) && Number(minMag) <= Number(maxMag)
    && Number.isSafeInteger(Number(exposures)) && Number(exposures) >= 1
    && Number(exposureTime) >= 0 && Number(settlingTime) >= 0
    && Number.isFinite(Number(settlingTime) * 1000);

  function updateOptions(next: Record<string, string>, nextRotation: string) {
    options.current = {
      minMag: Number(next.minMag),
      maxMag: Number(next.maxMag),
      rotation: nextRotation,
      exposures: Number(next.exposures),
      exposureTime: Number(next.exposureTime),
      settlingTime: Number(next.settlingTime),
    };
  }

  function updateList(kind: 'skip' | 'retry', text: string) {
    const list = starNumbers(text, points.length);
    if (kind === 'skip') {
      setSkip(text);
      if (list) skipList.current = list;
    } else {
      setRetry(text);
      if (list) retryList.current = list;
    }
  }

  function selectGrid(name: string, text: string) {
    setWarning('');
    try {
      setGrid({ name, ...parseGrid(text) });
      setGridError('');
    } catch (cause) {
      setGrid(undefined);
      setGridError(cause instanceof Error ? cause.message : String(cause));
    }
    updateList('skip', '');
    updateList('retry', '');
    missingList.current.clear();
    setMissing('');
    setStates({});
    setCurrentStar(undefined);
    setDataId('');
    setDataPath('');
  }

  async function refreshGrids() {
    setGridBusy(true);
    try {
      const { files, warnings } = await window.electron.scripts.pointingGrids();
      setAvailable(files);
      setGridWarnings(warnings);
      setGridError('');
      if (grid && customGrid?.name !== grid.name) {
        const updated = files.find((item) => item.name === grid.name);
        if (!updated) {
          setGrid(undefined);
          setGridError(`Grid "${grid.name}" is no longer available.`);
        } else if (updated.text !== grids.get(grid.name)) {
          selectGrid(updated.name, updated.text);
        }
      }
    } catch (cause) {
      setGridError(cause instanceof Error ? cause.message : String(cause));
    } finally {
      setGridBusy(false);
    }
  }

  async function openGrid() {
    setGridBusy(true);
    setGridError('');
    try {
      const file = await window.electron.scripts.open('grid');
      if (file) {
        const name = file.path.split(/[\\/]/).at(-1) ?? file.path;
        setCustomGrid({ name, text: file.text });
        selectGrid(name, file.text);
      }
    } catch (cause) {
      setGridError(cause instanceof Error ? cause.message : String(cause));
    } finally {
      setGridBusy(false);
    }
  }

  function markStar(star: number, state: StarState) {
    setStates((previous) => ({ ...previous, [star]: state }));
  }

  function skipCurrent() {
    if (currentStar === undefined) return;
    skipList.current.add(currentStar);
    retryList.current.delete(currentStar);
    updateList('skip', formatStars(skipList.current));
    updateList('retry', formatStars(retryList.current));
  }

  function start() {
    updateOptions(fieldsByKey, rotation);
    void runner.start(async (run) => {
      setWarning('');
      updateList('skip', '');
      updateList('retry', '');
      missingList.current.clear();
      setMissing('');
      setDataId('');
      setDataPath('');
      setStates({});
      run.report('Checking the pointing error probe');
      const { probe, position } = await readInstrument(run, model);
      await run.checkpoint();
      const date = new Date(Math.round(Date.now() / 100) * 100).toISOString().slice(0, 21);
      const path = await window.electron.scripts.createPointingData(
        date,
        pointingHeader(date, position) + (simulation ? '! Simulated pointing data\n' : ''),
        simulation
      );

      await run.checkpoint();
      setDataPath(path);
      let next = 1;
      let entries = 0;
      try {
        while (true) {
          await run.checkpoint();
          const retryStar = [...retryList.current]
            .filter((star) => !skipList.current.has(star))
            .sort((a, b) => a - b)[0];
          if (retryStar === undefined && next > points.length) {
            const hasMissing = [...missingList.current].some((star) => !skipList.current.has(star));
            if (!attendedRef.current && hasMissing) {
              setCurrentStar(undefined);
              await run.pause('Some stars are missing. Queue retries, skip the remaining stars, or enable Attended Mode to finish.');
              continue;
            }
            break;
          }

          const star = retryStar ?? next++;
          if (retryStar !== undefined) {
            retryList.current.delete(star);
            updateList('retry', formatStars(retryList.current));
          }

          const markMissing = () => {
            missingList.current.add(star);
            setMissing(formatStars(missingList.current));
          };
          // As in STUI, skipping controls future selection. Finish an active measurement.
          if (skipList.current.has(star)) {
            run.report(`Skipping star ${star}`);
            markMissing();
            continue;
          }
          setCurrentStar(star);
          markStar(star, 'measuring');

          let measurement: Awaited<ReturnType<typeof measureStar>>;
          try {
            measurement = await measureStar(
              run, points[star - 1], () => options.current!,
              probe, star, points.length
            );
          } catch (cause) {
            await run.checkpoint();
            run.broadcast('warning', `Pointing Data script failed to measure star ${star} of ${points.length}`);
            markStar(star, 'failed');
            markMissing();
            const detail = cause instanceof Error ? cause.message : String(cause);
            const message = `Star ${star} failed. ${detail}`;
            setWarning(message);
            if (attendedRef.current) {
              retryList.current.add(star);
              updateList('retry', formatStars(retryList.current));
              await run.pause(message);
            }
            continue;
          }

          await run.checkpoint();

          setCurrentStar(undefined);
          const id = await window.electron.scripts.appendPointingData(
            measurement.row, entries + 1, star
          );
          entries += 1;
          setDataId(id);
          missingList.current.delete(star);
          if (retryList.current.delete(star)) updateList('retry', formatStars(retryList.current));
          setMissing(formatStars(missingList.current));
          markStar(star, 'measured');
        }
      } finally {
        setCurrentStar(undefined);
        setStates((previous) => {
          const nextStates = { ...previous };
          Object.entries(nextStates).forEach(([star, state]) => {
            if (state === 'measuring') delete nextStates[Number(star)];
          });
          return nextStates;
        });
      }
    });
  }

  const wrongObservatory = !simulation && observatory?.toUpperCase() !== 'APO';
  const invalidStars = (value: string) => starNumbers(value, points.length) === null;

  return (
    <ScriptWindow
      title={simulation ? 'Pointing Data · Simulation' : 'Pointing Data'}
      runner={runner}
      start={start}
      startDisabled={wrongObservatory || !grid || gridBusy || !valid}
      resumeDisabled={!valid || invalidStars(skip) || invalidStars(retry)}
    >
      {wrongObservatory && <Alert severity='info'>Pointing Data uses the APO 2.5m TCC and guider.</Alert>}
      <PointingGrid points={points} states={states} />
      <Stack direction='row' spacing={1} alignItems='center'>
        <TextField
          select size='small' label='Grid' value={grid?.name ?? ''}
          title='Choose the azimuth and altitude grid for the entire run.'
          slotProps={{ select: { onOpen: () => void refreshGrids() } }}
          onChange={(event) => {
            const name = event.target.value;
            const text = grids.get(name);
            if (text !== undefined) selectGrid(name, text);
          }} disabled={active}
          sx={{ flex: 1, minWidth: 0 }}
        >
          {!grids.size && <MenuItem disabled>{gridBusy ? 'Loading grids…' : 'No grids found'}</MenuItem>}
          {[...grids.keys()].sort().map((name) =>
            <MenuItem value={name} key={name} disabled={gridBusy}>{name}</MenuItem>
          )}
        </TextField>
        {grid && <Typography variant='body2'>
          {currentStar === undefined ? `${points.length} stars` : `${currentStar} of ${points.length} stars`}
        </Typography>}
        <Button onClick={() => void openGrid()} disabled={active || gridBusy}>Open grid…</Button>
      </Stack>
      {gridError && <Alert severity='error' sx={{ whiteSpace: 'pre-wrap' }}>{gridError}</Alert>}
      {gridWarnings.length > 0 && (
        <Alert severity='warning' sx={{ whiteSpace: 'pre-wrap', overflowWrap: 'anywhere', flexShrink: 0 }}>
          {gridWarnings.join('\n')}
        </Alert>
      )}
      {grid && grid.warnings.length > 0 && (
        <Alert severity='warning' sx={{ whiteSpace: 'pre-wrap', overflowWrap: 'anywhere', flexShrink: 0 }}>
          {grid.warnings.join('\n')}
        </Alert>
      )}
      <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: 2 }}>
        {fields.map(({ key, label, help, ...limits }) => (
          <Tooltip key={key} title={help} describeChild>
            <TextField
              size='small' type='number' label={label} value={fieldsByKey[key]}
              onChange={(event) => setFieldsByKey({ ...fieldsByKey, [key]: event.target.value })}
              onBlur={() => {
                if (valid) updateOptions(fieldsByKey, rotation);
              }}
              onKeyDown={(event) => {
                if (event.key === 'Enter' && valid) updateOptions(fieldsByKey, rotation);
              }}
              slotProps={{ htmlInput: {
                min: 'min' in limits ? limits.min : undefined,
                step: 'step' in limits ? limits.step : 'any',
              } }}
            />
          </Tooltip>
        ))}
        <TextField
          select size='small' label='Rot Type' value={rotation}
          title='Rotation reference for the slew. The rotation angle is zero.'
          sx={{ gridColumn: 1, gridRow: 3 }}
          onChange={(event) => {
            setRotation(event.target.value);
            if (options.current) options.current.rotation = event.target.value;
          }}
        >
          {['Object', 'Horizon', 'Mount'].map((item) => <MenuItem key={item} value={item}>{item}</MenuItem>)}
        </TextField>
      </Box>
      {!valid && <Alert severity='warning'>
        Enter valid magnitudes, exposure count, and times.
        {active && ' The last valid settings remain in use.'}
      </Alert>}
      <Stack direction='row' flexWrap='wrap'>
        <FormControlLabel
          label='Simulation'
          title='Use simulated measurements and fail every even-numbered star.'
          control={<Checkbox checked={simulation} disabled={active} onChange={(event) => {
            const enabled = event.target.checked;
            setSimulation(enabled);
            setFieldsByKey({ ...fieldsByKey, settlingTime: enabled ? '0.0' : '2.0' });
          }} />}
        />
        <FormControlLabel
          label='Attended mode'
          title='Pause on a failed star to retry or skip it. Unattended runs pause at the end for missing stars.'
          control={<Checkbox checked={attended} onChange={(event) => {
            attendedRef.current = event.target.checked;
            setAttended(event.target.checked);
          }} />}
        />
        <Button title='Skip future attempts for this star. An active measurement will finish.' onClick={skipCurrent} disabled={!active || runner.state === 'cancelling' || currentStar === undefined}>Skip current star</Button>
        <Button
          disabled={!missing || runner.state === 'cancelling' || invalidStars(skip)}
          title='Queue all missing stars except those in Stars to Skip.'
          onClick={() => updateList('retry', formatStars(
            new Set([...missingList.current].filter((star) => !skipList.current.has(star)))
          ))}
        >Retry missing</Button>
      </Stack>
      <Stack spacing={1.25} sx={{ flexShrink: 0 }}>
        {warning && <Alert severity='warning' onClose={() => setWarning('')}>{warning}</Alert>}
        <Stack direction='row' spacing={2} alignItems='baseline'>
          <Typography component='label' htmlFor='missing-stars'>Missing Stars</Typography>
          <Box
            component='output'
            title='Read-only list of skipped and unsuccessfully measured stars.'
            id='missing-stars'
            sx={{ flex: 1, minWidth: 0, overflowWrap: 'anywhere', userSelect: 'text' }}
          >
            {missing}
          </Box>
        </Stack>
        {(['skip', 'retry'] as const).map((kind) => {
          const text = kind === 'skip' ? skip : retry;
          return (
            <TextField
              key={kind} size='small' label={kind === 'skip' ? 'Stars to Skip' : 'Stars to Retry'} value={text}
              title={kind === 'skip'
                ? 'Pause to enter star numbers to skip. Start clears this list.'
                : 'Pause to queue star numbers for retry. Start clears this list.'}
              disabled={!grid || (active && !paused)}
              error={invalidStars(text)}
              helperText={invalidStars(text) ? `Enter star numbers from 1 to ${points.length}, separated by spaces.` : undefined}
              onChange={(event) => updateList(kind, event.target.value)}
              onBlur={() => {
                const list = starNumbers(text, points.length);
                if (list) updateList(kind, formatStars(list));
              }}
            />
          );
        })}
        <Typography variant='body2' title='ID of the most recently saved measurement.'>
          Saved Data ID <Box component='span' sx={{ ml: 1, userSelect: 'text' }}>{dataId}</Box>
        </Typography>
        <TextField
          size='small' label='Saved data file' value={dataPath}
          slotProps={{ htmlInput: { readOnly: true, title: dataPath } }}
        />
      </Stack>
    </ScriptWindow>
  );
}
