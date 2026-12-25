/*
 *  @Author: José Sánchez-Gallego (gallegoj@uw.edu)
 *  @Date: 2026-12-25
 *  @Filename: Configuration.tsx
 *  @License: BSD 3-clause (http://www.opensource.org/licenses/BSD-3-Clause)
 */

import {
  Alert,
  AlertTitle,
  Box,
  InputAdornment,
  LinearProgress,
  Stack,
  Typography,
} from '@mui/material';
import { RefreshCw, X } from 'lucide-react';
import React from 'react';
import {
  BosonHeader,
  CommandIconButton,
  HeaderIconButton,
  Panel,
  SearchBox,
  SegmentedControl,
  WindowTitle,
} from 'renderer/components';
import { useKeyword, useServerChanges } from 'renderer/hooks';
import { getString } from 'renderer/keywords';
import { isVersionAtLeast } from 'renderer/version';
import Diagram from './Diagram';
import {
  type ConfigurationData,
  filterFibres,
  type Instrument,
} from './fibres';
import { SAVE_COMMAND } from './files';
import { Cartons, Fibres, Summary, Versions } from './Overview';
import TargetTable from './TargetTable';
import useConfiguration from './useConfiguration';

/** The first version of jaeger that creates the files. Also in `windows.rs`, for the menu. */
const MINIMUM_VERSION = '2.1.0';

/** Previous versions that are also valid, for testing. */
const TEST_VERSIONS = ['2.0.1a1', '2.0.2a1'];

/** Of the column with the panels. The targets use the rest. */
const SIDE_WIDTH = 300;

const INSTRUMENTS = { BOSS: 'BOSS', APOGEE: 'APOGEE' };
const VIEWS = { diagram: 'Diagram', table: 'Table' };

function Message({ children }: { children: React.ReactNode }) {
  return (
    <Typography
      variant='body2'
      color='textSecondary'
      sx={{ p: 3, textAlign: 'center' }}
    >
      {children}
    </Typography>
  );
}

interface TargetsProps {
  data: ConfigurationData;
  searchText: string;
  instrument: Instrument;
  onInstrumentChange: (instrument: Instrument) => void;
  carton: string | null;
  /** Whether they may be those of the configuration loaded now. */
  current: boolean;
}

function Targets(props: TargetsProps) {
  const { data, searchText, instrument, onInstrumentChange, carton, current } =
    props;
  const [view, setView] = React.useState('diagram');

  const all = React.useMemo(
    () => data.fibres.filter((fibre) => fibre.instrument === instrument),
    [data, instrument]
  );
  const selected = React.useMemo(
    () => filterFibres(all, { instrument, text: searchText, carton }),
    [all, instrument, searchText, carton]
  );
  const selectedSet = React.useMemo(() => new Set(selected), [selected]);
  const isTable = view === 'table';

  return (
    <Panel
      title='Targets'
      note={
        selected.length === all.length
          ? all.length
          : `${selected.length} of ${all.length}`
      }
      actions={
        <Stack direction='row' spacing={1}>
          <SegmentedControl
            label='Instrument'
            options={INSTRUMENTS}
            value={instrument}
            onChange={(value) => onInstrumentChange(value as Instrument)}
          />
          <SegmentedControl
            label='View'
            options={VIEWS}
            value={view}
            onChange={setView}
          />
        </Stack>
      }
      flush={isTable}
      fill
    >
      {/* The colours are only for the current state. */}
      <Box sx={{ height: '100%', opacity: current ? 1 : 0.45 }}>
        {!isTable && <Diagram fibres={all} selected={selectedSet} />}
        {isTable && selected.length > 0 && <TargetTable fibres={selected} />}
        {isTable && selected.length === 0 && (
          <Message>No targets found</Message>
        )}
      </Box>
    </Panel>
  );
}

function ConfigurationView() {
  const { id, loaded, isActive, notice, hasFailed, result, update } =
    useConfiguration();
  const data = result?.data;

  const [searchText, setSearchText] = React.useState('');
  const [instrument, setInstrument] = React.useState<Instrument>('BOSS');
  const [selectedCarton, setCarton] = React.useState<string | null>(null);

  const fibres = React.useMemo(
    () => data?.fibres.filter((fibre) => fibre.instrument === instrument) ?? [],
    [data, instrument]
  );
  // It may not be in the new configuration, or in the other instrument.
  const carton = fibres.some((fibre) => fibre.carton === selectedCarton)
    ? selectedCarton
    : null;

  return (
    <>
      <BosonHeader>
        <WindowTitle sx={{ flexGrow: 1 }}>Configuration</WindowTitle>
        <CommandIconButton
          Icon={RefreshCw}
          label='Update the configuration'
          runningLabel='Updating the configuration'
          command={SAVE_COMMAND}
          send={update}
        />
        <SearchBox
          value={searchText}
          onChange={(event) => setSearchText(event.target.value)}
          placeholder='Search targets'
          defaultWidth={180}
          expandedWidth={220}
          endAdornment={
            searchText && (
              <InputAdornment position='end'>
                <HeaderIconButton
                  Icon={X}
                  label='Clear search'
                  tooltip={false}
                  onClick={() => setSearchText('')}
                  sx={{ p: 0.25 }}
                />
              </InputAdornment>
            )
          }
        />
      </BosonHeader>

      {notice && (
        <Alert
          severity={notice.severity}
          sx={{ flexShrink: 0, mx: 2, mt: 1.5 }}
        >
          <AlertTitle>{notice.title}</AlertTitle>
          {notice.text}
        </Alert>
      )}
      {typeof id !== 'number' && (
        <Message>
          {id === null
            ? 'The configuration that is loaded is not in the database, so there is no information about it.'
            : 'It is not known which configuration is loaded. Use the button at the top to ask jaeger.'}
        </Message>
      )}
      {typeof id === 'number' && (
        <Box
          sx={{
            display: 'grid',
            gridTemplateColumns: `${SIDE_WIDTH}px minmax(0, 1fr)`,
            flexGrow: 1,
            minHeight: 0,
          }}
        >
          <Stack
            spacing={1.5}
            sx={{
              minHeight: 0,
              overflow: 'auto',
              pl: 2,
              pr: 0.75,
              py: 1.5,
              '& > *': { flexShrink: 0 },
            }}
          >
            <Summary id={id} data={data} loaded={loaded} current={isActive} />
            {data && (
              <>
                <Fibres data={data} current={isActive} />
                <Cartons
                  fibres={fibres}
                  selected={carton}
                  onSelect={setCarton}
                />
                <Versions data={data} />
              </>
            )}
          </Stack>
          <Stack
            spacing={1.5}
            sx={{ minHeight: 0, minWidth: 0, pl: 0.75, pr: 2, py: 1.5 }}
          >
            {result?.state === 'failed' && !hasFailed && (
              <Alert severity='error'>{result.error}</Alert>
            )}
            {data && (
              <Targets
                data={data}
                searchText={searchText}
                instrument={instrument}
                onInstrumentChange={setInstrument}
                carton={carton}
                current={isActive}
              />
            )}
            {!data && hasFailed && result?.state === 'failed' && (
              <Message>
                There is no file with the data of configuration {id}
              </Message>
            )}
            {!data && result?.state !== 'failed' && (
              <Box sx={{ px: 3, py: 2 }}>
                <Message>
                  {result === null
                    ? 'Not connected'
                    : result.state === 'saving'
                      ? 'Waiting for jaeger to create the file of the configuration'
                      : 'Loading the configuration'}
                </Message>
                {result !== null && <LinearProgress />}
              </Box>
            )}
          </Stack>
        </Box>
      )}
    </>
  );
}

/** Instead of the configuration, if the window was open when boson started. */
function VersionNeeded({ version }: { version: string | undefined }) {
  return (
    <>
      <BosonHeader>
        <WindowTitle>Configuration</WindowTitle>
      </BosonHeader>
      <Message>
        This window needs jaeger {MINIMUM_VERSION} or later.{' '}
        {version
          ? `The current version is ${version}.`
          : 'The current version is not known.'}
      </Message>
    </>
  );
}

/** The configuration that is loaded in jaeger, with the target of each fibre. */
export default function Configuration() {
  // The configurations of other server are different, even with the same ID.
  const server = useServerChanges();
  const version = getString(useKeyword('jaeger.version'));
  return (
    <Box
      component='main'
      sx={{ display: 'flex', flexDirection: 'column', height: '100%' }}
    >
      {isVersionAtLeast(version, MINIMUM_VERSION) ||
      TEST_VERSIONS.includes(version ?? '') ? (
        <ConfigurationView key={server} />
      ) : (
        <VersionNeeded version={version} />
      )}
    </Box>
  );
}
