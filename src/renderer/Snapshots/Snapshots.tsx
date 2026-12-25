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
import FpsStatus from './FpsStatus';
import PdfViewer from './PdfViewer';
import { getFileName, getLockingPositioner } from './model';
import useSnapshots from './useSnapshots';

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

  const [zoom, setZoom] = React.useState(1);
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
          <Box sx={{ width: 90, px: 1.5, display: 'flex', flexShrink: 0 }}>
            <Slider
              aria-label='Zoom'
              value={zoom}
              onChange={(_, value) => setZoom(value)}
              min={1}
              max={6}
              step={1}
              marks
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
            zoom={zoom}
            searchText={searchText}
          />
        ) : (
          <Typography color='text.secondary' sx={{ p: 3, textAlign: 'center' }}>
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
