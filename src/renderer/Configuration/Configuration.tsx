/*
 *  @Author: José Sánchez-Gallego (gallegoj@uw.edu)
 *  @Date: 2026-12-25
 *  @Filename: Configuration.tsx
 *  @License: BSD 3-clause (http://www.opensource.org/licenses/BSD-3-Clause)
 */

import {
  Alert,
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
import { useServerChanges } from 'renderer/hooks';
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
}

function Targets(props: TargetsProps) {
  const { data, searchText, instrument, onInstrumentChange, carton } = props;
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
      {!isTable && <Diagram fibres={all} selected={selectedSet} />}
      {isTable && selected.length > 0 && <TargetTable fibres={selected} />}
      {isTable && selected.length === 0 && <Message>No targets found</Message>}
    </Panel>
  );
}

function ConfigurationView() {
  const { id, loaded, isCurrent, result } = useConfiguration();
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
            <Summary id={id} data={data} loaded={loaded} current={isCurrent} />
            {data && (
              <>
                <Fibres data={data} />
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
            {result?.state === 'failed' && (
              <Alert severity='error'>{result.error}</Alert>
            )}
            {data && (
              <Targets
                data={data}
                searchText={searchText}
                instrument={instrument}
                onInstrumentChange={setInstrument}
                carton={carton}
              />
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

/** The configuration that is loaded in jaeger, with the target of each fibre. */
export default function Configuration() {
  // The configurations of other server are different, even with the same ID.
  const server = useServerChanges();
  return (
    <Box
      component='main'
      sx={{ display: 'flex', flexDirection: 'column', height: '100%' }}
    >
      <ConfigurationView key={server} />
    </Box>
  );
}
