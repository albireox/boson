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
  useFeedback,
  useIsCurrent,
  useKeywords,
} from 'renderer/hooks';
import {
  formatVersions,
  getMismatches,
  getVersion,
  getVersionCommands,
  getVersionRows,
} from './actorVersions';

function getProblem(result: ActorResult | undefined) {
  if (result?.state === 'late') return 'No reply';
  if (result?.state === 'failed') return result.error ?? 'Failed';
  return undefined;
}

/** The versions of boson and the actors. They are only asked for with the button. */
export default function Versions() {
  const actors = useActors();
  const rows = getVersionRows(actors);
  const keywords = useKeywords(rows.map(({ keyword }) => keyword));
  const isCurrent = useIsCurrent();
  const isConnected = useConnectionStatus()?.state === 'connected';
  const { results, isWaiting, run } = useActorCommands();
  const { showError } = useFeedback();
  const mismatches = getMismatches(rows, keywords);

  const [boson, setBoson] = React.useState('');
  React.useEffect(() => {
    getAppVersion().then(setBoson).catch(console.error);
  }, []);

  const copy = () => {
    navigator.clipboard
      .writeText(formatVersions(rows, keywords, boson))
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
            The actors use different versions of {mismatches.join(' and ')}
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
              {rows.map(({ actor, component, keyword }) => {
                const value = keywords[keyword];
                const version = getVersion(value);
                const problem = component
                  ? undefined
                  : getProblem(results.get(actor));
                return (
                  <TableRow key={keyword}>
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
                          component && mismatches.includes(component)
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
