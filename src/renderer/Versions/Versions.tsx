/*
 *  @Author: José Sánchez-Gallego (gallegoj@uw.edu)
 *  @Date: 2026-12-24
 *  @Filename: Versions.tsx
 *  @License: BSD 3-clause (http://www.opensource.org/licenses/BSD-3-Clause)
 */

import {
  Alert,
  Box,
  Button,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableRow,
  Typography,
} from '@mui/material';
import { getVersion as getAppVersion } from '@tauri-apps/api/app';
import { Copy } from 'lucide-react';
import React from 'react';
import type { Keyword } from 'renderer/api';
import {
  BosonHeader,
  HeaderIconButton,
  Panel,
  Value,
  WindowContent,
  WindowTitle,
} from 'renderer/components';
import {
  type ActorResult,
  useActorCommands,
  useActors,
  useConnectionStatus,
  useDelayed,
  useFeedback,
  useIsCurrent,
  useKeywordHistory,
  useKeywords,
} from 'renderer/hooks';
import {
  CAMERAS_COMMAND,
  formatVersions,
  getMismatches,
  getRowValues,
  getSharedComponent,
  getVersion,
  getVersionCommands,
  getVersionRows,
} from './actorVersions';

function getProblem(result: ActorResult | undefined) {
  if (result?.state === 'late') return 'No reply';
  if (result?.state === 'failed') return result.error ?? 'Failed';
  return undefined;
}

/** The last values can arrive after the command has finished, in milliseconds. */
const VALUES_DELAY = 1000;

/** fliswarm does not fail the command if a camera does not reply. */
function getCameraProblem(result: ActorResult, value: Keyword | undefined) {
  if (value && value.date >= result.sentAt) return undefined;
  return getProblem(result) ?? 'No reply';
}

/** The versions of boson and the actors. They are only asked for with the button. */
export default function Versions() {
  const actors = useActors();
  const rows = getVersionRows(actors);
  const values = getRowValues(
    useKeywords(rows.map(({ keyword }) => keyword)),
    useKeywordHistory('fliswarm.version')
  );
  const isCurrent = useIsCurrent();
  const isConnected = useConnectionStatus()?.state === 'connected';
  const { results, isWaiting, run } = useActorCommands();
  const { showError } = useFeedback();
  const mismatches = getMismatches(rows, values);
  const camerasResult = results.get(CAMERAS_COMMAND);
  const haveCamerasFinished = useDelayed(
    camerasResult !== undefined && camerasResult.state !== 'waiting',
    VALUES_DELAY
  );

  const [boson, setBoson] = React.useState('');
  React.useEffect(() => {
    getAppVersion().then(setBoson).catch(console.error);
  }, []);

  const copy = () => {
    navigator.clipboard
      .writeText(formatVersions(rows, values, boson))
      .catch(showError);
  };

  return (
    <Box
      component='main'
      sx={{ display: 'flex', flexDirection: 'column', height: '100%' }}
    >
      <BosonHeader>
        <WindowTitle sx={{ flexGrow: 1 }}>Versions</WindowTitle>
        <HeaderIconButton Icon={Copy} label='Copy as text' onClick={copy} />
        <Button
          variant='contained'
          disabled={!isConnected || isWaiting || actors.length === 0}
          onClick={() => run(getVersionCommands(actors))}
        >
          Get versions
        </Button>
      </BosonHeader>
      <WindowContent sx={{ px: 2, py: 1.5 }}>
        {mismatches.length > 0 && (
          <Alert severity='warning' sx={{ mb: 1.5 }}>
            There are different versions of {mismatches.join(' and ')}
          </Alert>
        )}
        <Panel title='Actors' note={boson && `boson ${boson}`} flush>
          <Table>
            <TableHead>
              <TableRow>
                <TableCell>Actor</TableCell>
                <TableCell>Component</TableCell>
                <TableCell>Version</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {rows.map((row) => {
                const { id, actor, component, camera } = row;
                const value = values[id];
                const version = getVersion(value);
                const shared = getSharedComponent(row);
                let problem: string | undefined;
                if (!component) problem = getProblem(results.get(actor));
                else if (camera && camerasResult && haveCamerasFinished) {
                  problem = getCameraProblem(camerasResult, value);
                }
                return (
                  <TableRow key={id}>
                    <TableCell sx={{ color: 'text.secondary' }}>
                      {component ? '' : actor}
                    </TableCell>
                    <TableCell sx={{ color: 'text.secondary' }}>
                      {component}
                    </TableCell>
                    <TableCell>
                      <Value
                        current={version !== undefined && isCurrent(value)}
                        severity={
                          shared && mismatches.includes(shared)
                            ? 'warning'
                            : 'normal'
                        }
                      >
                        {version ?? '?'}
                      </Value>
                      {problem && (
                        <Typography variant='body2' color='error'>
                          {problem}
                        </Typography>
                      )}
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        </Panel>
      </WindowContent>
    </Box>
  );
}
