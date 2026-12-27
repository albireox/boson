/*
 *  @Author: José Sánchez-Gallego (gallegoj@uw.edu)
 *  @Date: 2026-12-26
 *  @Filename: Weather.tsx
 *  @License: BSD 3-clause (http://www.opensource.org/licenses/BSD-3-Clause)
 */

import {
  Box,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableRow,
  Typography,
} from '@mui/material';
import { RefreshCw } from 'lucide-react';
import type { Keyword } from 'renderer/api';
import {
  BosonHeader,
  CommandIconButton,
  Field,
  getValueColor,
  ObservatoryWindow,
  Panel,
  Value,
  WindowContent,
  WindowTitle,
} from 'renderer/components';
import {
  useIsCurrent,
  useKeywordHistory,
  useKeywords,
  useNow,
} from 'renderer/hooks';
import {
  getLastUpdate,
  getReading,
  getVolumes,
  getWeather,
  isRecent,
  type Reading,
  UPDATE_COMMAND,
  WEATHER_KEYWORDS,
} from './status';

const TITLE = 'Weather';

const LABEL = { color: 'text.secondary', whiteSpace: 'nowrap' } as const;

type IsReliable = (keyword: Keyword | undefined) => boolean;

interface ReadingCellProps {
  /** `null` if it does not exist. */
  reading: Reading | null;
  isReliable: IsReliable;
}

function ReadingCell({ reading, isReliable }: ReadingCellProps) {
  const color = reading
    ? getValueColor(reading.keywords.every(isReliable), reading.severity)
    : 'text.secondary';
  return (
    <TableCell align='right' sx={{ color }}>
      {reading?.text ?? '-'}
    </TableCell>
  );
}

const formatNumber = (value: number | undefined) => value?.toFixed(0) ?? '?';

function WeatherView() {
  const keywords = useKeywords(WEATHER_KEYWORDS);
  const volumes = getVolumes(useKeywordHistory('apo.diskspace'));
  const isCurrent = useIsCurrent();
  const now = useNow(10_000);

  const isReliable: IsReliable = (keyword) =>
    isCurrent(keyword) && isRecent(keyword, now);

  const updatedAt = getLastUpdate(keywords);
  const isUpdated = WEATHER_KEYWORDS.some((name) => isReliable(keywords[name]));

  const dust = [
    { label: 'PT, outside', small: 'apo.dusta', large: 'apo.dustb' },
    { label: '35 m enclosure', small: 'apo.dustc', large: 'apo.dustd' },
  ] as const;
  const sky = [
    { label: 'DIMM flux 1', name: 'apo.dimmflux1' },
    { label: 'DIMM flux 2', name: 'apo.dimmflux2' },
    { label: 'IRSC mean', name: 'apo.irscmean' },
    { label: 'IRSC deviation', name: 'apo.irscsd' },
  ] as const;

  return (
    <>
      <BosonHeader>
        <WindowTitle sx={{ flexGrow: 1 }}>{TITLE}</WindowTitle>
        {updatedAt !== undefined && (
          <Typography
            variant='caption'
            noWrap
            sx={{ color: isUpdated ? 'text.secondary' : 'warning.main', pr: 1 }}
          >
            {isUpdated ? 'Updated at' : 'No data since'}{' '}
            {new Date(updatedAt).toISOString().slice(11, 19)} UTC
          </Typography>
        )}
        <CommandIconButton
          Icon={RefreshCw}
          label='Update'
          command={UPDATE_COMMAND}
        />
      </BosonHeader>
      <WindowContent sx={{ px: 2, py: 1.5 }}>
        <Box
          sx={{
            display: 'grid',
            gridTemplateColumns: 'minmax(0, 3fr) minmax(0, 2fr)',
            gap: 1.5,
            '& > :first-of-type, & > :last-child': { gridColumn: '1 / -1' },
          }}
        >
          <Panel title='Weather and enclosure' flush>
            <Table sx={{ tableLayout: 'fixed' }}>
              <TableHead>
                <TableRow>
                  <TableCell />
                  <TableCell align='right'>Telescope</TableCell>
                  <TableCell align='right'>Site</TableCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {getWeather(keywords).map(({ label, telescope, site }) => (
                  <TableRow key={label}>
                    <TableCell sx={LABEL}>{label}</TableCell>
                    <ReadingCell reading={telescope} isReliable={isReliable} />
                    <ReadingCell reading={site} isReliable={isReliable} />
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </Panel>

          <Panel title='Dust' note='per 0.1 ft³' flush>
            <Table>
              <TableHead>
                <TableRow>
                  <TableCell />
                  {['0.3 μm', '1.0 μm'].map((size) => (
                    <TableCell
                      key={size}
                      align='right'
                      sx={{ textTransform: 'none', whiteSpace: 'nowrap' }}
                    >
                      {size}
                    </TableCell>
                  ))}
                </TableRow>
              </TableHead>
              <TableBody>
                {dust.map(({ label, small, large }) => (
                  <TableRow key={label}>
                    <TableCell sx={LABEL}>{label}</TableCell>
                    {[small, large].map((name) => (
                      <ReadingCell
                        key={name}
                        reading={getReading(keywords, name, 0)}
                        isReliable={isReliable}
                      />
                    ))}
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </Panel>

          <Panel title='Sky' note='ADU'>
            {sky.map(({ label, name }) => (
              <Field key={name} label={label}>
                <Value current={isReliable(keywords[name])}>
                  {getReading(keywords, name, 1).text}
                </Value>
              </Field>
            ))}
          </Panel>

          <Panel title='Disk space' flush>
            {volumes.length === 0 ? (
              <Typography
                variant='body2'
                color='textSecondary'
                sx={{ px: 2, pb: 1.5 }}
              >
                Not received yet
              </Typography>
            ) : (
              <Table>
                <TableHead>
                  <TableRow>
                    <TableCell>Volume</TableCell>
                    <TableCell align='right'>Size (GB)</TableCell>
                    <TableCell align='right'>Free (GB)</TableCell>
                    <TableCell align='right'>Free (%)</TableCell>
                  </TableRow>
                </TableHead>
                <TableBody>
                  {volumes.map((volume) => {
                    const current = isReliable(volume.keyword);
                    return (
                      <TableRow key={volume.name}>
                        <TableCell
                          sx={{
                            color: 'text.secondary',
                            overflowWrap: 'anywhere',
                          }}
                        >
                          {volume.name}
                        </TableCell>
                        <TableCell
                          align='right'
                          sx={{ color: getValueColor(current) }}
                        >
                          {formatNumber(volume.size)}
                        </TableCell>
                        {[volume.free, volume.freePercentage].map(
                          (value, index) => (
                            <TableCell
                              key={index}
                              align='right'
                              sx={{
                                color: getValueColor(current, volume.severity),
                              }}
                            >
                              {formatNumber(value)}
                            </TableCell>
                          )
                        )}
                      </TableRow>
                    );
                  })}
                </TableBody>
              </Table>
            )}
          </Panel>
        </Box>
      </WindowContent>
    </>
  );
}

/** What `apo` sends, which only exists at APO. */
export default function Weather() {
  return (
    <ObservatoryWindow title={TITLE} observatory='APO'>
      <WeatherView />
    </ObservatoryWindow>
  );
}
