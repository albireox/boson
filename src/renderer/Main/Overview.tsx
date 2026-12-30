/*
 *  @Author: José Sánchez-Gallego (gallegoj@uw.edu)
 *  @Date: 2026-12-26
 *  @Filename: Overview.tsx
 *  @License: BSD 3-clause (http://www.opensource.org/licenses/BSD-3-Clause)
 */

import {
  Box,
  Link,
  Stack,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableRow,
} from '@mui/material';
import { RefreshCw } from 'lucide-react';
import React from 'react';
import { openWindow, sendCommand } from 'renderer/api';
import useAlerts from 'renderer/Alerts/useAlerts';
import {
  CommandIconButton,
  getValueColor,
  Panel,
  ToneSwatch,
  Value,
} from 'renderer/components';
import { getPositioners } from 'renderer/Fps/positioners';
import type { Limits } from 'renderer/guiderStatus';
import {
  useFeedback,
  useIsCurrent,
  useKeyword,
  useKeywordHistory,
  useKeywords,
  useNow,
  useObservatory,
  useStore,
  useTccKeywords,
} from 'renderer/hooks';
import { Interlocks, PLC_KEYWORDS, readBits } from 'renderer/plc';
import {
  getAlerts,
  getApogee,
  getBoss,
  getDisk,
  getEnclosure,
  getFps,
  getGuider,
  getHal,
  getSummary,
  getSystemKeywords,
  getTcc,
  getTelescope,
  getUpdateCommands,
  type System,
  TCC_KEYWORDS,
} from './systems';

/** To know if the MCP stops sending messages, in milliseconds. */
const CHECK_INTERVAL = 30_000;

/** The systems of the observatory. Only uses the values that are current. */
function useSystems(): System[] {
  const observatory = useObservatory();
  const isApo = observatory !== 'LCO';
  const isCurrent = useIsCurrent();
  const received = {
    ...useKeywords(getSystemKeywords(observatory)),
    ...useTccKeywords(TCC_KEYWORDS),
  };
  const keywords = Object.fromEntries(
    Object.entries(received).filter(([, keyword]) => isCurrent(keyword))
  );
  const plc = useKeywords(isApo ? PLC_KEYWORDS : []);
  const now = useNow(isApo ? CHECK_INTERVAL : null);
  const [limits] = useStore<{ rms: Limits; fwhm: Limits }>('guider.limits');

  const statuses = useKeywordHistory('jaeger.positioner_status');
  const {
    'jaeger.n_positioners': count,
    'jaeger.locked': locked,
    'jaeger.locked_by': lockedBy,
    'jaeger.manually_disabled': manually,
    'jaeger.permanently_disabled': permanently,
  } = keywords;
  const positioners = React.useMemo(
    () =>
      getPositioners({
        statuses: statuses.filter(isCurrent),
        count,
        locked,
        lockedBy,
        disabled: [manually, permanently],
      }),
    [statuses, isCurrent, count, locked, lockedBy, manually, permanently]
  );
  const interlocks = React.useMemo(
    () => new Interlocks(readBits(plc, isCurrent)),
    [plc, isCurrent]
  );

  const alerts = useAlerts();
  const areAlertsCurrent = isCurrent(useKeyword('alerts.activeAlerts'));

  const disks = useKeywordHistory('apo.diskspace');

  return [
    getTcc(keywords, observatory),
    ...(isApo
      ? [getTelescope(keywords, interlocks, now), getEnclosure(keywords)]
      : []),
    getFps(keywords, positioners),
    getGuider(keywords, limits),
    getHal(keywords),
    getBoss(keywords, observatory),
    getApogee(keywords),
    getAlerts(alerts, areAlertsCurrent),
    ...(isApo ? [getDisk(disks.filter(isCurrent))] : []),
  ];
}

/** Without space for the three columns the details go below. */
const NARROW = '@container (max-width: 440px)';

const NARROW_ROWS = {
  [NARROW]: {
    '& tr': { display: 'grid', gridTemplateColumns: '122px minmax(0, 1fr)' },
    '& tr > *': { width: 'auto' },
    '& tr > :not(:last-child)': { borderBottom: 0 },
    '& tbody tr > :last-child': { gridColumn: '1 / -1', pl: 4.5, pt: 0 },
    '& th:last-child': { display: 'none' },
  },
};

/** Asks all the actors for their status. One that fails does not affect the others. */
function UpdateButton() {
  const observatory = useObservatory();
  const { showError } = useFeedback();
  const failed = React.useRef<string[]>([]);

  const send = async (command: string) => {
    const succeeded = await sendCommand(command).then(
      (result) => result.succeeded,
      () => false
    );
    if (!succeeded) {
      // Together, since only the last error is shown.
      failed.current.push(command);
      showError(`Failed: ${failed.current.join(', ')}`);
    }
    return succeeded;
  };

  return (
    <CommandIconButton
      Icon={RefreshCw}
      label='Update the status of all the systems'
      runningLabel='Updating the status'
      command={getUpdateCommands(observatory)}
      before={() => {
        failed.current = [];
        return true;
      }}
      send={send}
    />
  );
}

const TONE_LABELS: Partial<Record<System['tone'], string>> = {
  success: 'OK',
  warning: 'Warning',
  error: 'Error',
  unknown: 'Not known',
};

function SystemRow({ system }: { system: System }) {
  const { name, window, state, tone, details } = system;
  return (
    <TableRow
      {...(window !== null && {
        hover: true,
        onClick: () => openWindow(window),
        sx: { cursor: 'pointer' },
      })}
    >
      <TableCell sx={{ whiteSpace: 'nowrap', verticalAlign: 'top' }}>
        <Stack direction='row' spacing={1} sx={{ alignItems: 'center' }}>
          <Box role='img' aria-label={TONE_LABELS[tone]}>
            <ToneSwatch tone={tone} />
          </Box>
          {window === null ? (
            <Box component='span' sx={{ color: 'text.secondary' }}>
              {name}
            </Box>
          ) : (
            // For the keyboard. The click is handled by the row.
            <Link
              component='button'
              underline='none'
              aria-label={`Open the window of ${name}`}
              sx={{ font: 'inherit', color: 'text.secondary' }}
            >
              {name}
            </Link>
          )}
        </Stack>
      </TableCell>
      <TableCell sx={{ verticalAlign: 'top' }}>{state}</TableCell>
      <TableCell sx={{ overflowWrap: 'anywhere' }}>
        {details.length === 0 && '-'}
        <Stack direction='row' sx={{ flexWrap: 'wrap', columnGap: 2 }}>
          {details.map(({ text, severity }) => (
            <Box
              key={text}
              component='span'
              sx={{
                minWidth: 0,
                color:
                  severity === 'normal'
                    ? 'text.secondary'
                    : getValueColor(true, severity),
              }}
            >
              {text}
            </Box>
          ))}
        </Stack>
      </TableCell>
    </TableRow>
  );
}

/** The state of the telescope and the instruments, with what needs attention. */
export default function Overview() {
  const systems = useSystems();
  const { text, severity } = getSummary(systems);

  return (
    <Panel
      title='Overview'
      note={
        <Value severity={severity} sx={{ fontSize: 'inherit' }}>
          {text}
        </Value>
      }
      actions={<UpdateButton />}
      flush
    >
      {/* The states change often, and the columns should not move. */}
      <Box sx={{ containerType: 'inline-size' }}>
        <Table sx={{ tableLayout: 'fixed', ...NARROW_ROWS }}>
          <TableHead>
            <TableRow>
              <TableCell sx={{ width: 122 }}>System</TableCell>
              <TableCell sx={{ width: 150 }}>State</TableCell>
              <TableCell>Details</TableCell>
            </TableRow>
          </TableHead>
          <TableBody>
            {systems.map((system) => (
              <SystemRow key={system.name} system={system} />
            ))}
          </TableBody>
        </Table>
      </Box>
    </Panel>
  );
}
