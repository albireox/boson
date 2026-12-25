/*
 *  @Author: José Sánchez-Gallego (gallegoj@uw.edu)
 *  @Date: 2026-12-24
 *  @Filename: Snapshots.tsx
 *  @License: BSD 3-clause (http://www.opensource.org/licenses/BSD-3-Clause)
 */

import {
  Box,
  Button,
  InputAdornment,
  Menu,
  MenuItem,
  Slider,
  Tooltip,
  Typography,
} from '@mui/material';
import { ChevronDown, ExternalLink, X } from 'lucide-react';
import React from 'react';
import { openInBrowser } from 'renderer/api';
import {
  BosonHeader,
  HeaderIconButton,
  SearchBox,
  WindowTitle,
} from 'renderer/components';
import { getFpsState } from 'renderer/fpsStatus';
import {
  useConnectionStatus,
  useFeedback,
  useKeywords,
  useServerChanges,
} from 'renderer/hooks';
import { FULL_VIEW } from 'renderer/panZoom';
import FpsStatus from './FpsStatus';
import { MAX_ZOOM } from './geometry';
import PdfViewer from './PdfViewer';
import { getFileName, getLockingPositioner } from './model';
import useSnapshots from './useSnapshots';

const MAX_STEP = Math.log2(MAX_ZOOM);
const MARKS = Array.from({ length: MAX_STEP + 1 }, (_, value) => ({ value }));

function SnapshotsView({ connected }: { connected: boolean }) {
  const { showError } = useFeedback();
  const snapshots = useSnapshots();
  const keywords = useKeywords([
    'jaeger.folded',
    'jaeger.locked',
    'jaeger.locked_by',
    'jaeger.fps_status',
  ]);
  const locked = keywords['jaeger.locked'];
  const lockedBy = keywords['jaeger.locked_by'];

  // The snapshot chosen by the user, until there is a new one.
  const [choice, setChoice] = React.useState({ path: '', count: 0 });
  const path =
    choice.count === snapshots.length ? choice.path : snapshots.at(-1);

  // The next snapshots are shown with the same one, to compare them.
  const [view, setView] = React.useState(FULL_VIEW);
  const [menuAnchor, setMenuAnchor] = React.useState<HTMLElement | null>(null);

  // Search the positioner that locks the FPS, but let the user change it.
  const [searchText, setSearchText] = React.useState('');
  const [lockState, setLockState] = React.useState<unknown[]>([]);
  if (lockState[0] !== locked || lockState[1] !== lockedBy) {
    setLockState([locked, lockedBy]);
    const positioner = getLockingPositioner(locked, lockedBy);
    if (positioner !== undefined) setSearchText(positioner);
  }

  const state = getFpsState(
    keywords['jaeger.fps_status'],
    keywords['jaeger.folded'],
    locked
  );

  return (
    <>
      <BosonHeader>
        <Box sx={{ flexGrow: 1, minWidth: 0, display: 'flex' }}>
          <Button
            variant='text'
            disabled={!path}
            onClick={(event) => setMenuAnchor(event.currentTarget)}
            endIcon={path && <ChevronDown size={14} />}
            sx={{ minWidth: 0 }}
          >
            <WindowTitle component='span'>
              {path ? getFileName(path) : 'Snapshots'}
            </WindowTitle>
          </Button>
        </Box>
        <Tooltip title='Zoom'>
          <Box
            sx={{
              // As large as possible without cutting the name of the file.
              width: 'clamp(90px, 100vw - 592px, 260px)',
              px: 1.5,
              display: 'flex',
              flexShrink: 0,
            }}
          >
            <Slider
              aria-label='Zoom'
              // Each step multiplies the zoom, as the wheel does.
              value={Math.log2(view.zoom)}
              onChange={(_, value) =>
                setView(({ center }) => ({ center, zoom: 2 ** value }))
              }
              min={0}
              max={MAX_STEP}
              step={0.05}
              shiftStep={0.5}
              marks={MARKS}
              getAriaValueText={(value) => `${(2 ** value).toFixed(1)}×`}
            />
          </Box>
        </Tooltip>
        <HeaderIconButton
          Icon={ExternalLink}
          label='Open in browser'
          disabled={!path}
          onClick={() => {
            if (path) openInBrowser(path).catch(showError);
          }}
        />
        <SearchBox
          value={searchText}
          onChange={(event) => setSearchText(event.target.value)}
          placeholder='Positioner'
          defaultWidth={140}
          expandedWidth={150}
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

      <Menu
        anchorEl={menuAnchor}
        open={menuAnchor !== null}
        onClose={() => setMenuAnchor(null)}
        slotProps={{ paper: { sx: { maxHeight: '70%' } } }}
      >
        {/* Newest first. */}
        {snapshots.toReversed().map((item) => (
          <MenuItem
            key={item}
            selected={item === path}
            onClick={() => {
              setChoice({ path: item, count: snapshots.length });
              setMenuAnchor(null);
            }}
          >
            {getFileName(item)}
          </MenuItem>
        ))}
      </Menu>

      <Box sx={{ position: 'relative', flexGrow: 1, minHeight: 0 }}>
        {path ? (
          <PdfViewer
            key={path}
            path={path}
            view={view}
            setView={setView}
            searchText={searchText}
          />
        ) : (
          <Typography color='textSecondary' sx={{ p: 3, textAlign: 'center' }}>
            No snapshots yet
          </Typography>
        )}
        {connected && state && <FpsStatus state={state} />}
      </Box>
    </>
  );
}

export default function Snapshots() {
  const status = useConnectionStatus();
  const server = useServerChanges();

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
      {/* The snapshots of other server are not valid. */}
      <SnapshotsView key={server} connected={status?.state === 'connected'} />
    </Box>
  );
}
