import {
  Alert,
  Box,
  Button,
  Checkbox,
  FormControlLabel,
  MenuItem,
  Stack,
  TextField,
  Typography,
} from '@mui/material';
import { useRef, useState } from 'react';
import { useStore } from 'renderer/hooks';
import denseGrid from './grids/155 stars alt 20-86.dat?raw';
import sparseGrid from './grids/20 stars alt 25-80.dat?raw';
import PointingGrid from './PointingGrid';
import { measureStar, parseGrid, pointingHeader, readInstrument } from './pointing';
import type { PointingOptions, StarState } from './pointing';
import ScriptWindow from './ScriptWindow';
import useScriptRun from './useScriptRun';

const builtInGrids = [
  { name: '20 stars alt 25-80', points: parseGrid(sparseGrid) },
  { name: '155 stars alt 20-86', points: parseGrid(denseGrid) },
];

const fields = [
  { key: 'minMag', label: 'Minimum magnitude', initial: '4' },
  { key: 'maxMag', label: 'Maximum magnitude', initial: '6' },
  { key: 'exposures', label: 'Exposures per star', initial: '1', min: 1, step: 1 },
  { key: 'exposureTime', label: 'Exposure time (s)', initial: '5', min: 0 },
  { key: 'settlingTime', label: 'Settling time (s)', initial: '2', min: 0 },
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
  const runner = useScriptRun();
  const [customGrid, setCustomGrid] = useState<(typeof builtInGrids)[number]>();
  const [gridId, setGridId] = useState('');
  const [gridBusy, setGridBusy] = useState(false);
  const [gridError, setGridError] = useState('');
  const grid = gridId === 'custom' ? customGrid : builtInGrids.find(({ name }) => name === gridId);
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

  function selectGrid(id: string) {
    setGridId(id);
    updateList('skip', '');
    updateList('retry', '');
    missingList.current.clear();
    setMissing('');
    setStates({});
    setCurrentStar(undefined);
    setGridError('');
  }

  async function openGrid() {
    setGridBusy(true);
    setGridError('');
    try {
      const file = await window.electron.scripts.open('grid');
      if (file) {
        const loaded = parseGrid(file.text);
        setCustomGrid({ name: file.path.split(/[\\/]/).at(-1) ?? file.path, points: loaded });
        selectGrid('custom');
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
    markStar(currentStar, 'skipped');
  }

  function start() {
    updateOptions(fieldsByKey, rotation);
    void runner.start(async (run) => {
      run.report('Checking the pointing error probe');
      const { probe, position } = await readInstrument(run);
      await run.checkpoint();
      const date = new Date().toISOString();
      const path = await window.electron.scripts.createPointingData(
        `ptdata_${date.replace(/:/g, '-')}.dat`,
        pointingHeader(date, position)
      );
      if (!path) {
        run.report('Pointing data file selection cancelled');
        return false;
      }

      await run.checkpoint();
      setDataPath(path);
      setDataId('');
      setStates({});
      missingList.current.clear();
      setMissing('');
      let next = 1;
      let entries = 0;
      let offeredRetry = false;
      try {
        while (true) {
          await run.checkpoint();
          const retryStar = [...retryList.current]
            .filter((star) => !skipList.current.has(star))
            .sort((a, b) => a - b)[0];
          if (retryStar === undefined && next > points.length) {
            const hasMissing = [...missingList.current].some((star) => !skipList.current.has(star));
            if (!attendedRef.current && hasMissing && !offeredRetry) {
              offeredRetry = true;
              setCurrentStar(undefined);
              await run.pause('Some stars are missing. Use Retry Missing to queue them.');
              continue;
            }
            break;
          }

          const star = retryStar ?? next++;
          offeredRetry = false;
          if (retryStar !== undefined) {
            retryList.current.delete(star);
            updateList('retry', formatStars(retryList.current));
          }

          const skipped = () => skipList.current.has(star);
          const markMissing = (state: 'skipped' | 'failed') => {
            markStar(star, state);
            missingList.current.add(star);
            setMissing(formatStars(missingList.current));
          };
          if (skipped()) {
            markMissing('skipped');
            continue;
          }
          setCurrentStar(star);
          markStar(star, 'measuring');

          let measurement: Awaited<ReturnType<typeof measureStar>>;
          try {
            measurement = await measureStar(
              run, points[star - 1], () => options.current!,
              probe, `star ${star} of ${points.length}`, skipped
            );
          } catch (cause) {
            await run.checkpoint();
            markMissing(skipped() ? 'skipped' : 'failed');
            if (!skipped() && attendedRef.current) {
              retryList.current.add(star);
              updateList('retry', formatStars(retryList.current));
              const detail = cause instanceof Error ? cause.message : String(cause);
              await run.pause(`Star ${star} failed. ${detail}`);
              if (skipped()) markMissing('skipped');
            }
            continue;
          }

          await run.checkpoint();
          if (!measurement || skipped()) {
            markMissing('skipped');
            continue;
          }

          const id = `entry ${entries + 1} star ${star} ${measurement.name}`;
          setCurrentStar(undefined);
          await window.electron.scripts.appendPointingData(`${measurement.row}  ! ${id}\n`);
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

  const wrongObservatory = observatory?.toUpperCase() !== 'APO';
  const invalidStars = (value: string) => starNumbers(value, points.length) === null;

  return (
    <ScriptWindow
      title='Pointing Data'
      runner={runner}
      start={start}
      startDisabled={wrongObservatory || !grid || gridBusy || !valid || invalidStars(skip) || invalidStars(retry)}
      resumeDisabled={!valid || invalidStars(skip) || invalidStars(retry)}
    >
      {wrongObservatory && <Alert severity='info'>Pointing Data uses the APO 2.5m TCC and guider.</Alert>}
      <Stack direction='row' spacing={1} alignItems='center'>
        <TextField
          select size='small' label='Azimuth/altitude grid' value={gridId}
          onChange={(event) => selectGrid(event.target.value)} disabled={active || gridBusy}
          sx={{ flex: 1, minWidth: 0 }}
        >
          {builtInGrids.map(({ name }) => <MenuItem value={name} key={name}>{name}</MenuItem>)}
          {customGrid && <MenuItem value='custom'>{customGrid.name}</MenuItem>}
        </TextField>
        <Button onClick={() => void openGrid()} disabled={active || gridBusy}>Open grid…</Button>
      </Stack>
      {gridError && <Alert severity='error'>{gridError}</Alert>}
      <PointingGrid points={points} states={states} />
      {grid && <Typography variant='body2' align='center'>
        {currentStar === undefined ? `${points.length} stars` : `Star ${currentStar} of ${points.length}`}
      </Typography>}
      <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: 2 }}>
        {fields.map(({ key, label, ...limits }) => (
          <TextField
            key={key} size='small' type='number' label={label} value={fieldsByKey[key]}
            onChange={(event) => setFieldsByKey({ ...fieldsByKey, [key]: event.target.value })}
            onBlur={() => {
              if (valid) updateOptions(fieldsByKey, rotation);
            }}
            onKeyDown={(event) => {
              if (event.key === 'Enter' && valid) updateOptions(fieldsByKey, rotation);
            }}
            slotProps={{ htmlInput: { min: 'min' in limits ? limits.min : undefined, step: 'step' in limits ? limits.step : 'any' } }}
          />
        ))}
        <TextField
          select size='small' label='Rotation type' value={rotation}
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
          label='Attended mode'
          control={<Checkbox checked={attended} onChange={(event) => {
            attendedRef.current = event.target.checked;
            setAttended(event.target.checked);
          }} />}
        />
        <Button onClick={skipCurrent} disabled={!active || runner.state === 'cancelling' || currentStar === undefined}>Skip current star</Button>
        <Button
          disabled={!missing || (active && !paused)}
          onClick={() => updateList('retry', formatStars(
            new Set([...missingList.current].filter((star) => !skipList.current.has(star)))
          ))}
        >Retry missing</Button>
      </Stack>
      <TextField size='small' label='Missing stars' value={missing} slotProps={{ input: { readOnly: true } }} />
      {(['skip', 'retry'] as const).map((kind) => {
        const text = kind === 'skip' ? skip : retry;
        return (
          <TextField
            key={kind} size='small' label={`Stars to ${kind}`} value={text}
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
      {dataPath && <TextField size='small' label='Saved data file' value={dataPath} slotProps={{ input: { readOnly: true } }} />}
      {dataId && <Typography variant='body2'>Saved data ID · {dataId}</Typography>}
    </ScriptWindow>
  );
}
