/*
 *  @Author: José Sánchez-Gallego (gallegoj@uw.edu)
 *  @Date: 2026-12-24
 *  @Filename: Interlocks.tsx
 *  @License: BSD 3-clause (http://www.opensource.org/licenses/BSD-3-Clause)
 */

import {
  Box,
  Breadcrumbs,
  ButtonBase,
  InputAdornment,
  Link,
  Stack,
  Typography,
} from '@mui/material';
import { ChevronRight, List, RefreshCw, X } from 'lucide-react';
import React from 'react';
import { openWindow } from 'renderer/api';
import {
  BosonHeader,
  CommandIconButton,
  HeaderIconButton,
  ObservatoryWindow,
  Panel,
  SearchBox,
  ToneSwatch,
  WindowTitle,
} from 'renderer/components';
import { getTextColor } from 'renderer/components/ToneSwatch';
import { useContentHeight, useKeywords } from 'renderer/hooks';
import { getNumber } from 'renderer/keywords';
import {
  getDescription,
  getPath,
  RESULTS,
  searchSignals,
  STATUS_COMMAND,
  useInterlocks,
} from 'renderer/plc';
import Causes, { Entry } from './Causes';
import {
  getHardware,
  getSummaryStatus,
  HARDWARE_BITS,
  HARDWARE_LABELS,
  type HardwareName,
  SUMMARIES,
} from './hardware';
import LogicDiagram from './LogicDiagram';
import SiteDiagram from './SiteDiagram';
import TelescopeDiagram from './TelescopeDiagram';

const SIDE_WIDTH = 372;
/** With more the list is too long to be useful. */
const MAX_RESULTS = 100;

interface HardwareListProps {
  hardware: ReturnType<typeof getHardware>;
  onOpen: (name: string) => void;
}

function HardwareList({ hardware, onOpen }: HardwareListProps) {
  return (
    <Stack sx={{ flexGrow: 1, minWidth: 0, justifyContent: 'center' }}>
      {(Object.keys(HARDWARE_LABELS) as HardwareName[]).map((name) => {
        const { text, tone } = hardware[name];
        return (
          <ButtonBase
            key={name}
            onClick={() => onOpen(HARDWARE_BITS[name])}
            sx={{
              display: 'grid',
              // The long values are cut instead of making the row wider than the list.
              gridTemplateColumns: 'minmax(0, 1fr)',
              justifyItems: 'start',
              px: 0.75,
              py: 0,
              borderRadius: 0.5,
              textAlign: 'left',
              '&:hover': { bgcolor: 'action.hover' },
            }}
          >
            <Typography variant='caption' color='textSecondary' noWrap>
              {HARDWARE_LABELS[name]}
            </Typography>
            <Stack
              direction='row'
              spacing={0.75}
              sx={{ alignItems: 'center', maxWidth: '100%' }}
            >
              <ToneSwatch tone={tone} />
              <Typography
                variant='value'
                noWrap
                sx={{ color: getTextColor(tone) }}
              >
                {text}
              </Typography>
            </Stack>
          </ButtonBase>
        );
      })}
    </Stack>
  );
}

function InterlocksView() {
  const interlocks = useInterlocks();
  const { 'tcc.AxePos': axes } = useKeywords(['tcc.AxePos']);
  const hardware = getHardware(interlocks);
  const side = useContentHeight();

  // The result that is shown, and those that lead to it.
  const [path, setPath] = React.useState(['azimuth']);
  const [searchText, setSearchText] = React.useState('');
  const current = path[path.length - 1];
  const state = interlocks.getState(current);
  const logic = RESULTS.get(current)?.logic;
  const causes = interlocks.getCauses(current);
  const isUnknown = SUMMARIES.every(
    ({ name }) => interlocks.getState(name) === undefined
  );

  const openPath = (newPath: string[]) => {
    setPath(newPath);
    setSearchText('');
  };
  const openName = (name: string) => {
    const newPath = getPath(name);
    if (newPath) openPath(newPath);
  };

  const matches = searchText.trim() ? searchSignals(searchText) : null;

  const getCausesTitle = () => {
    if (state === undefined) return 'Not known because of';
    return state ? 'No problems' : 'Prevented by';
  };

  return (
    <>
      <BosonHeader>
        <WindowTitle sx={{ flexGrow: 1 }}>Interlocks</WindowTitle>
        <HeaderIconButton
          Icon={List}
          label='List all the signals'
          onClick={() => openWindow('signals')}
        />
        <CommandIconButton
          Icon={RefreshCw}
          label='Update the status'
          runningLabel='Updating the status'
          command={STATUS_COMMAND}
        />
        <SearchBox
          value={searchText}
          onChange={(event) => setSearchText(event.target.value)}
          placeholder='Search signals'
          defaultWidth={170}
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

      <Box
        sx={{
          display: 'grid',
          gridTemplateColumns: 'repeat(4, 1fr)',
          gap: 1.5,
          flexShrink: 0,
          p: 2,
          pb: 1.5,
        }}
      >
        {SUMMARIES.map((summary) => {
          const status = getSummaryStatus(
            summary,
            interlocks.getState(summary.name)
          );
          const isSelected = !matches && path[0] === summary.name;
          return (
            <ButtonBase
              key={summary.name}
              aria-pressed={isSelected}
              onClick={() => openPath([summary.name])}
              sx={{
                display: 'block',
                px: 1.5,
                py: 1,
                textAlign: 'left',
                border: 1,
                borderColor: isSelected ? 'text.secondary' : 'divider',
                borderRadius: 1,
                bgcolor: isSelected ? 'action.selected' : 'background.paper',
                '&:hover': { bgcolor: 'action.hover' },
              }}
            >
              <Typography variant='h6' component='h2' noWrap>
                {summary.title}
              </Typography>
              <Stack
                direction='row'
                spacing={0.75}
                sx={{ alignItems: 'center' }}
              >
                <ToneSwatch tone={status.tone} />
                <Typography
                  variant='value'
                  noWrap
                  sx={{ color: getTextColor(status.tone) }}
                >
                  {status.text}
                </Typography>
              </Stack>
            </ButtonBase>
          );
        })}
      </Box>

      <Box sx={{ display: 'flex', flexGrow: 1, minHeight: 0 }}>
        {/* It always has the same height, unlike the logic, so it decides the maximum one
            of the window. */}
        <Box
          ref={side.outer}
          sx={{ width: SIDE_WIDTH, flexShrink: 0, overflowY: 'auto' }}
        >
          <Stack ref={side.inner} spacing={1.5} sx={{ pl: 2, pr: 0.75, pb: 2 }}>
            <Panel title='Stop buttons'>
              <SiteDiagram interlocks={interlocks} onOpen={openName} />
            </Panel>
            <Panel title='Telescope'>
              <Stack direction='row' spacing={1}>
                <Box sx={{ width: 156, flexShrink: 0, alignSelf: 'center' }}>
                  <TelescopeDiagram
                    hardware={hardware}
                    altitude={getNumber(axes, 1)}
                  />
                </Box>
                <HardwareList hardware={hardware} onOpen={openName} />
              </Stack>
            </Panel>
          </Stack>
        </Box>

        <Stack
          spacing={1.5}
          sx={{
            flexGrow: 1,
            minWidth: 0,
            overflowY: 'auto',
            pl: 0.75,
            pr: 2,
            pb: 2,
            '& > *': { flexShrink: 0 },
            // So that both columns end together.
            '& > :last-child': { flexGrow: 1 },
          }}
        >
          {matches ? (
            <Panel title='Signals' note={`${matches.length} found`}>
              <Stack sx={{ mx: -1 }}>
                {matches.slice(0, MAX_RESULTS).map((name) => (
                  <Entry
                    key={name}
                    name={name}
                    state={interlocks.getState(name)}
                    onClick={getPath(name) && (() => openName(name))}
                  />
                ))}
              </Stack>
              {matches.length > MAX_RESULTS && (
                <Typography variant='body2' color='textSecondary'>
                  Write more to see the rest.
                </Typography>
              )}
            </Panel>
          ) : (
            <>
              <Panel
                title={getCausesTitle()}
                note={
                  !isUnknown && causes.length > 0 ? causes.length : undefined
                }
              >
                {isUnknown ? (
                  <Typography variant='body2'>
                    The state of the interlocks is not known. Use the button at
                    the top to update it.
                  </Typography>
                ) : causes.length > 0 ? (
                  <Causes causes={causes} onOpen={openPath} />
                ) : (
                  <Typography variant='body2' color='textSecondary'>
                    {getDescription(current)}
                  </Typography>
                )}
              </Panel>
              <Panel title='Logic'>
                <Breadcrumbs
                  separator={<ChevronRight size={13} />}
                  sx={{ pb: 1 }}
                >
                  {path.slice(0, -1).map((name, index) => (
                    <Link
                      key={name}
                      component='button'
                      variant='value'
                      color='textSecondary'
                      underline='hover'
                      onClick={() => openPath(path.slice(0, index + 1))}
                    >
                      {name}
                    </Link>
                  ))}
                  <Typography variant='value' color='textPrimary'>
                    {current}
                  </Typography>
                </Breadcrumbs>
                {logic && interlocks.evaluate(logic) === !state && (
                  <Typography
                    variant='body2'
                    sx={{ color: 'warning.main', pb: 1 }}
                  >
                    The PLC reports that it is {state ? 'true' : 'false'}, which
                    does not match this logic.
                  </Typography>
                )}
                <Box sx={{ overflowX: 'auto' }}>
                  <LogicDiagram
                    name={current}
                    interlocks={interlocks}
                    onOpen={(name) => openPath([...path, name])}
                  />
                </Box>
              </Panel>
            </>
          )}
        </Stack>
      </Box>
    </>
  );
}

export default function Interlocks() {
  return (
    <ObservatoryWindow title='Interlocks' observatory='APO'>
      <InterlocksView />
    </ObservatoryWindow>
  );
}
