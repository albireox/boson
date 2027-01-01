/*
 *  @Author: José Sánchez-Gallego (gallegoj@uw.edu)
 *  @Date: 2026-12-24
 *  @Filename: Fps.tsx
 *  @License: BSD 3-clause (http://www.opensource.org/licenses/BSD-3-Clause)
 */

import { Box, InputAdornment, Paper, Popper, Typography } from '@mui/material';
import { RefreshCw, X } from 'lucide-react';
import React from 'react';
import { setContentHeight } from 'renderer/api';
import {
  BosonHeader,
  CommandIconButton,
  HeaderIconButton,
  SearchBox,
  WindowTitle,
} from 'renderer/components';
import { isFpsMoving } from 'renderer/fpsStatus';
import {
  useIsCurrent,
  useKeywordHistory,
  useKeywordListener,
  useKeywords,
  useNow,
  useObservatory,
  useServerChanges,
  useStore,
  useWindowSize,
} from 'renderer/hooks';
import { STATUS_COMMANDS } from './commands';
import Details, { type FpsData } from './Details';
import Diagram from './Diagram';
import { FVC_KEYWORDS, getFvc } from './fvc';
import {
  getGfa,
  GFA_POWER_KEYWORDS,
  type OffDates,
  updateOffDates,
} from './gfas';
import { getPowerTone, IEB_KEYWORDS } from './ieb';
import { type Item, getPositionerName, parsePositionerName } from './items';
import { getLayout, type Layout, SEXTANTS } from './layout';
import {
  areReported,
  getLastDate,
  getMovingPositioners,
  getPositioners,
  type PositionerState,
} from './positioners';
import SidePanel from './SidePanel';
import StopButton from './StopButton';
import useAnimation from './useAnimation';
import useMovements from './useMovements';

const HEADER_HEIGHT = 50;
/** The minimum width of the panel. The diagram is square and uses the rest. */
const PANEL_WIDTH = 270;

const KEYWORDS = [
  'jaeger.configuration_loaded',
  'jaeger.folded',
  'jaeger.fps_status',
  'jaeger.locked',
  'jaeger.locked_by',
  'jaeger.manually_disabled',
  'jaeger.move_time',
  'jaeger.n_positioners',
  'jaeger.permanently_disabled',
  'jaeger.trajectory_dump_file',
  'jaeger.trajectory_file',
  ...IEB_KEYWORDS,
  ...FVC_KEYWORDS,
];

function useFpsData(layout: Layout): FpsData {
  const keywords: FpsData['keywords'] = useKeywords(KEYWORDS);
  const isCurrent = useIsCurrent();
  const currentKeywords: FpsData['keywords'] = Object.fromEntries(
    Object.entries(keywords).filter(([, keyword]) => isCurrent(keyword))
  );
  const statuses = useKeywordHistory('jaeger.positioner_status');
  const cameras = useKeywordHistory('fliswarm.status');
  const movements = useMovements();
  const exposures = useKeywordHistory('fliswarm.exposure_state');
  const nodes = useKeywordHistory('fliswarm.node');
  const [offDates, setOffDates] = React.useState<OffDates>({});
  useKeywordListener(GFA_POWER_KEYWORDS, (keyword) =>
    setOffDates((dates) => updateOffDates(dates, keyword))
  );
  // The cameras that stop sending their status.
  const now = useNow(30_000);

  const {
    'jaeger.n_positioners': count,
    'jaeger.locked': locked,
    'jaeger.locked_by': lockedBy,
    'jaeger.manually_disabled': manually,
    'jaeger.permanently_disabled': permanently,
  } = keywords;
  const isMoving = isFpsMoving(currentKeywords['jaeger.fps_status']);
  const lastPositioners = React.useMemo(
    () =>
      getPositioners({
        statuses,
        count,
        locked,
        lockedBy,
        disabled: [manually, permanently],
        movements,
      }),
    [statuses, count, locked, lockedBy, manually, permanently, movements]
  );
  const [isAnimated] = useStore<boolean>('fps.animate');
  const animation = useAnimation(
    keywords,
    currentKeywords,
    getLastDate(lastPositioners),
    isAnimated
  );
  const paths = animation?.paths;
  const positioners = React.useMemo(
    () =>
      isMoving
        ? getMovingPositioners(
            lastPositioners,
            layout.positioners.map(({ id }) => id),
            paths
          )
        : lastPositioners,
    [isMoving, lastPositioners, layout, paths]
  );

  const gfas = layout.gfas.map(({ id }) =>
    getGfa(
      id,
      {
        statuses: cameras,
        exposures,
        nodes,
        power: currentKeywords['jaeger.power_gfa'],
        computerPower: currentKeywords['jaeger.power_nuc'],
        offDates,
      },
      now
    )
  );

  const fvc = getFvc(
    { statuses: cameras, exposures, nodes },
    currentKeywords,
    now
  );

  return {
    layout,
    positioners,
    animation,
    gfas,
    fvc,
    keywords,
    currentKeywords,
  };
}

interface Hover {
  item: Item;
  element: Element;
}

function FpsView({ layout }: { layout: Layout }) {
  const data = useFpsData(layout);
  const { positioners, animation, gfas, fvc, currentKeywords } = data;

  const [searchText, setSearchText] = React.useState('');
  const [hover, setHover] = React.useState<Hover | null>(null);
  const [state, setState] = React.useState<PositionerState | null>(null);

  const searched = parsePositionerName(searchText);
  const isKnown =
    searched !== undefined &&
    (positioners.has(searched) ||
      layout.positioners.some(({ id }) => id === searched));
  const selected = isKnown ? searched : undefined;

  const highlighted = React.useMemo(
    () =>
      state &&
      new Set(
        layout.positioners
          .map(({ id }) => id)
          .filter((id) => (positioners.get(id)?.state ?? 'unknown') === state)
      ),
    [state, layout, positioners]
  );

  const { width, height } = useWindowSize();
  // The window cannot be taller than the diagram, to avoid an empty space.
  const maxSize = width - PANEL_WIDTH;
  React.useEffect(() => {
    setContentHeight(HEADER_HEIGHT + maxSize).catch(console.error);
  }, [maxSize]);
  const size = Math.min(maxSize, height - HEADER_HEIGHT);

  const isMoving = isFpsMoving(currentKeywords['jaeger.fps_status']);
  const select = (id: number | undefined) =>
    setSearchText(id === undefined ? '' : getPositionerName(id));

  return (
    <>
      <BosonHeader>
        <WindowTitle sx={{ flexGrow: 1 }}>FPS</WindowTitle>
        <StopButton isMoving={isMoving} />
        <CommandIconButton
          Icon={RefreshCw}
          label={
            isMoving
              ? 'The status cannot be updated while the FPS is moving'
              : 'Update the status'
          }
          runningLabel='Updating the status'
          command={STATUS_COMMANDS}
          disabled={isMoving}
        />
        <SearchBox
          value={searchText}
          onChange={(event) => setSearchText(event.target.value)}
          placeholder='Positioner'
          defaultWidth={140}
          expandedWidth={150}
          error={searchText !== '' && !isKnown}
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

      <Box sx={{ display: 'flex', flexGrow: 1, minHeight: 0 }}>
        <Box
          sx={{
            position: 'relative',
            width: size,
            height: size,
            flexShrink: 0,
            p: 1,
          }}
        >
          <Diagram
            layout={layout}
            positioners={positioners}
            animation={animation}
            gfas={gfas}
            fvc={fvc}
            robotPower={SEXTANTS.map((sextant) =>
              getPowerTone(currentKeywords['jaeger.power_sextant'], sextant)
            )}
            canPower={SEXTANTS.map((sextant) =>
              getPowerTone(currentKeywords['jaeger.power_can'], sextant)
            )}
            highlighted={highlighted}
            selected={selected}
            onHover={(item, element) =>
              setHover(item && element ? { item, element } : null)
            }
            onSelect={select}
          />
          {!isMoving && !animation && !areReported(positioners) && (
            <Paper
              variant='outlined'
              sx={{
                position: 'absolute',
                top: '50%',
                left: '50%',
                transform: 'translate(-50%, -50%)',
                width: 270,
                p: 1.5,
                textAlign: 'center',
                pointerEvents: 'none',
              }}
            >
              <Typography variant='body2'>
                The positions are not known. Use the button at the top to update
                the status.
              </Typography>
            </Paper>
          )}
        </Box>
        <Box
          sx={{
            flexGrow: 1,
            minWidth: 0,
            overflow: 'auto',
            borderLeft: 1,
            borderColor: 'divider',
            px: 2,
            pt: 1.5,
          }}
        >
          <SidePanel
            data={data}
            selected={selected}
            onSelect={select}
            onHighlight={setState}
          />
        </Box>
      </Box>

      <Popper
        open={hover !== null}
        anchorEl={hover?.element}
        placement='right'
        modifiers={[{ name: 'offset', options: { offset: [0, 12] } }]}
        sx={{ zIndex: 'tooltip', pointerEvents: 'none' }}
      >
        <Paper variant='outlined' sx={{ p: 1.25, maxWidth: 280 }}>
          {hover && <Details item={hover.item} data={data} />}
        </Paper>
      </Popper>
    </>
  );
}

export default function Fps() {
  const observatory = useObservatory();
  // The positions of other server are not valid.
  const server = useServerChanges();
  const layout = getLayout(observatory);

  return (
    <Box
      component='main'
      sx={{
        display: 'flex',
        flexDirection: 'column',
        height: '100%',
        overflow: 'hidden',
      }}
    >
      {layout ? (
        <FpsView key={`${observatory} ${server}`} layout={layout} />
      ) : (
        <>
          <BosonHeader>
            <WindowTitle>FPS</WindowTitle>
          </BosonHeader>
          <Typography color='textSecondary' sx={{ p: 3, textAlign: 'center' }}>
            There is not a diagram for {observatory}
          </Typography>
        </>
      )}
    </Box>
  );
}
