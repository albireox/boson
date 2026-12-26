/*
 *  @Author: José Sánchez-Gallego (gallegoj@uw.edu)
 *  @Date: 2026-12-24
 *  @Filename: TestActors.tsx
 *  @License: BSD 3-clause (http://www.opensource.org/licenses/BSD-3-Clause)
 */

import {
  Box,
  Button,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableRow,
  Typography,
} from '@mui/material';
import {
  BosonHeader,
  getValueColor,
  Panel,
  WindowContent,
  WindowTitle,
} from 'renderer/components';
import {
  type ActorResult,
  useActorCommands,
  useActors,
  useConnectionStatus,
} from 'renderer/hooks';

const STATES = {
  waiting: { text: 'Waiting', color: 'text.secondary' },
  late: { text: 'No reply', color: getValueColor(true, 'error') },
  succeeded: { text: 'OK', color: getValueColor(true) },
  failed: { text: 'Failed', color: getValueColor(true, 'error') },
} as const;

function getSummary(results: readonly ActorResult[]) {
  if (results.length === 0) return 'Not tested';
  const count = results.filter(({ state }) => state === 'succeeded').length;
  return `${count} of ${results.length} OK`;
}

function Row({ actor, result }: { actor: string; result?: ActorResult }) {
  return (
    <TableRow>
      <TableCell sx={{ color: 'text.secondary' }}>{actor}</TableCell>
      <TableCell
        sx={{
          color: result ? STATES[result.state].color : getValueColor(false),
        }}
      >
        {result ? STATES[result.state].text : '-'}
        {result?.error && (
          <Typography variant='body2' color='textSecondary'>
            {result.error}
          </Typography>
        )}
      </TableCell>
      <TableCell align='right' sx={{ color: 'text.secondary' }}>
        {result?.duration === undefined ? '' : `${result.duration} ms`}
      </TableCell>
    </TableRow>
  );
}

/** Sends a ping to all the actors, to know which ones do not answer. */
export default function TestActors() {
  const actors = useActors();
  const { results, isWaiting, run } = useActorCommands();
  const isConnected = useConnectionStatus()?.state === 'connected';

  return (
    <Box
      component='main'
      sx={{ display: 'flex', flexDirection: 'column', height: '100%' }}
    >
      <BosonHeader>
        <WindowTitle sx={{ flexGrow: 1 }}>Test actors</WindowTitle>
        <Button
          variant='contained'
          disabled={!isConnected || isWaiting || actors.length === 0}
          onClick={() =>
            run(new Map(actors.map((actor) => [actor, `${actor} ping`])))
          }
        >
          Test
        </Button>
      </BosonHeader>
      <WindowContent sx={{ px: 2, py: 1.5 }}>
        <Panel title='Actors' note={getSummary([...results.values()])} flush>
          <Table>
            <TableHead>
              <TableRow>
                <TableCell>Actor</TableCell>
                <TableCell>Result</TableCell>
                <TableCell align='right'>Time</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {actors.map((actor) => (
                <Row key={actor} actor={actor} result={results.get(actor)} />
              ))}
            </TableBody>
          </Table>
        </Panel>
      </WindowContent>
    </Box>
  );
}
