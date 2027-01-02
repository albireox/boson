/*
 *  @Author: José Sánchez-Gallego (gallegoj@uw.edu)
 *  @Date: 2027-01-01
 *  @Filename: Fvc.tsx
 *  @License: BSD 3-clause (http://www.opensource.org/licenses/BSD-3-Clause)
 */

import { Box, Stack, Tooltip, Typography } from '@mui/material';
import { ExternalLink } from 'lucide-react';
import React from 'react';
import { openInBrowser } from 'renderer/api';
import {
  BosonHeader,
  HeaderIconButton,
  SegmentedControl,
  StatusBadge,
  type StatusColor,
  Value,
  WindowTitle,
} from 'renderer/components';
import {
  FitsFrame,
  type FitsFrameHandle,
  ImageToolbar,
} from 'renderer/FitsFrame';
import {
  useFeedback,
  useIsCurrent,
  useServerChanges,
  useStore,
} from 'renderer/hooks';
import { FULL_VIEW } from 'renderer/panZoom';
import { PdfViewer } from 'renderer/Snapshots';
import {
  type Choice,
  getAvailableChoice,
  getImageName,
  getLoopKind,
  getMetrics,
  getPlotPath,
  getProcessedPath,
  isComplete,
  type LoopState,
  PLOTS,
} from './model';
import useLoop from './useLoop';

const CHOICES: Record<Choice, string> = { fits: 'FITS', ...PLOTS };

const DESCRIPTIONS: Record<Choice, string> = {
  fits: 'The last image',
  roughTransform: 'The first alignment, with the outer fiducials',
  similarityTransform: 'The fit to the outer fiducials, and all those matched',
  zhaoBurgeTransform: 'The final fit, with the robots that have a problem',
};

interface Badge {
  text: string;
  description: string;
  color?: StatusColor;
}

const BADGES: Partial<Record<LoopState, Badge>> = {
  running: {
    text: 'Loop running',
    description: 'The plots and the results are available when it ends',
  },
  done: {
    text: 'Loop complete',
    description: 'This is the last measurement, without a correction after it',
  },
  failed: {
    text: 'Loop failed',
    description:
      'It did not reach its target, or there was an error. These are the results of its last image',
    color: 'error',
  },
  missing: {
    text: 'Not analysed',
    description:
      'There are no results for this image. It may not be part of a loop',
  },
};

const SNAPSHOT_BADGES: typeof BADGES = {
  running: {
    text: 'Snapshot running',
    description: 'The plots and the results are available when it ends',
  },
  done: {
    text: 'Snapshot complete',
    description:
      'The results compare the measured positions of the robots with those that they report, and not with the configuration',
  },
  failed: {
    text: 'Snapshot failed',
    description: 'There was an error after analysing the image',
    color: 'error',
  },
  missing: {
    text: 'Snapshot not analysed',
    description:
      'There are no results for this image, for example because it does not have light',
  },
};

function FvcView() {
  const isCurrent = useIsCurrent();
  const { showError } = useFeedback();
  const { keywords, path, state } = useLoop();
  const [colormap] = useStore<string>('fvc.colormap');
  const [scale] = useStore<string>('fvc.scale');
  // Not those of the guider: with the minimum and maximum, a few bad pixels in the dark hide
  // all the fibres in the processed image.
  const [scalelim] = useStore<string>('fvc.scalelim');

  // Only for the image for which it was made, so that each loop starts with the FITS.
  const [selected, setSelected] = React.useState<{
    path: string | null;
    choice: Choice;
  }>({ path: null, choice: 'fits' });
  const choice = selected.path === path ? selected.choice : 'fits';
  const shown = getAvailableChoice(choice, state);
  const plotPath =
    path !== null && shown !== 'fits' ? getPlotPath(path, shown) : null;

  // All the plots have the same axes, so keep the zoom to compare them.
  const [view, setView] = React.useState(FULL_VIEW);
  const frame = React.useRef<FitsFrameHandle>(null);
  const kind = getLoopKind(keywords);
  const badge = (kind === 'snapshot' ? SNAPSHOT_BADGES : BADGES)[state];
  const isImageCurrent = isCurrent(keywords['jaeger.fvc_filename']);

  return (
    <>
      <BosonHeader>
        <Box sx={{ flexGrow: 1, minWidth: 0 }}>
          <WindowTitle>FVC</WindowTitle>
        </Box>
        {plotPath === null ? (
          <ImageToolbar
            section='fvc'
            onZoom={(direction) => frame.current?.zoom(direction)}
            onReset={() => frame.current?.reset()}
          />
        ) : (
          <HeaderIconButton
            Icon={ExternalLink}
            label='Open in browser'
            onClick={() => {
              openInBrowser(plotPath).catch(showError);
            }}
          />
        )}
        <Box sx={{ pl: 1, flexShrink: 0 }}>
          <SegmentedControl
            label='What to show'
            options={CHOICES}
            descriptions={DESCRIPTIONS}
            disabledOptions={isComplete(state) ? [] : Object.keys(PLOTS)}
            value={shown}
            onChange={(value) => setSelected({ path, choice: value as Choice })}
          />
        </Box>
      </BosonHeader>

      <Stack
        direction='row'
        useFlexGap
        sx={{
          flexShrink: 0,
          flexWrap: 'wrap',
          alignItems: 'center',
          columnGap: 3,
          rowGap: 0.5,
          px: 2,
          py: 1,
          borderBottom: 1,
          borderColor: 'divider',
        }}
      >
        {getMetrics(keywords, state).map((metric) => (
          <Tooltip key={metric.label} title={metric.description} describeChild>
            <Stack direction='row' spacing={1} sx={{ alignItems: 'baseline' }}>
              <Typography variant='body2' color='textSecondary' noWrap>
                {metric.label}
              </Typography>
              <Value current={isCurrent(metric.keyword)}>{metric.value}</Value>
            </Stack>
          </Tooltip>
        ))}
        <Stack
          direction='row'
          spacing={1}
          sx={{ flexGrow: 1, alignItems: 'center', minHeight: 24 }}
        >
          <Typography variant='body2' color='textSecondary'>
            Image
          </Typography>
          <Value current={isImageCurrent}>
            {path === null ? '?' : getImageName(path)}
          </Value>
          <Box role='status' sx={{ display: 'flex' }}>
            {badge && (
              <Tooltip
                title={
                  kind === 'unknown' && isComplete(state)
                    ? `${badge.description}. It may be a snapshot, since boson did not see the command`
                    : badge.description
                }
                describeChild
              >
                <span>
                  <StatusBadge
                    text={badge.text}
                    color={isImageCurrent ? badge.color : undefined}
                  />
                </span>
              </Tooltip>
            )}
          </Box>
        </Stack>
      </Stack>

      <Box sx={{ position: 'relative', flexGrow: 1, minHeight: 0 }}>
        {path === null && (
          <Typography color='textSecondary' sx={{ p: 3, textAlign: 'center' }}>
            No images yet
          </Typography>
        )}
        {/* Hidden instead of removed, since the images take some time to download. */}
        <FitsFrame
          ref={frame}
          display='fvc'
          // Wait to know whether there is a processed image, to not download both.
          path={state === 'unknown' ? null : path}
          processedPath={
            path !== null && isComplete(state)
              ? getProcessedPath(path)
              : undefined
          }
          isFullSize
          size='100%'
          options={{ colormap, scale, scalelim }}
          hidden={path === null || plotPath !== null}
        />
        {plotPath !== null && (
          <PdfViewer
            key={plotPath}
            path={plotPath}
            view={view}
            setView={setView}
          />
        )}
      </Box>
    </>
  );
}

/** The last loop of the FVC: its last image, with the plots and results of its analysis. */
export default function Fvc() {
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
      {/* The images of other server are not valid. */}
      <FvcView key={server} />
    </Box>
  );
}
