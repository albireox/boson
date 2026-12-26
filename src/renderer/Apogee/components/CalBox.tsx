/*
 *  @Author: José Sánchez-Gallego (gallegoj@uw.edu)
 *  @Date: 2026-12-24
 *  @Filename: CalBox.tsx
 *  @License: BSD 3-clause (http://www.opensource.org/licenses/BSD-3-Clause)
 */

import { Button, Checkbox, FormControlLabel } from '@mui/material';
import React from 'react';
import { getValueColor, Value } from 'renderer/components';
import { useIsCurrent, useKeywords } from 'renderer/hooks';
import { getCalShutterCommand, getCalSourceCommand } from '../commands';
import { getCalBoxSummary, getSourceNames, getSourceStates } from '../status';
import useDeviceCommand, { getVerbMessages } from '../useDeviceCommand';
import useLastValid from '../useLastValid';
import { toBoolean } from '../values';
import Row from './Row';
import Section from './Section';

export default function CalBox(props: {
  onMessage: (message: string) => void;
}) {
  const keywords = useKeywords([
    'apogeecal.calBoxController',
    'apogeecal.calShutter',
    'apogeecal.calSourceStatus',
    'apogeecal.calSourceNames',
  ]);
  const isCurrent = useIsCurrent();

  const shutter = useDeviceCommand(props.onMessage);
  const sources = useDeviceCommand(props.onMessage);

  const controller = keywords['apogeecal.calBoxController'];
  const shutterKeyword = keywords['apogeecal.calShutter'];
  const status = keywords['apogeecal.calSourceStatus'];
  const namesKeyword = keywords['apogeecal.calSourceNames'];

  const reportedOpen = toBoolean(shutterKeyword?.values[0]);
  const isOpen = useLastValid(reportedOpen, shutterKeyword !== undefined);

  // An incomplete list of names does not replace the previous one.
  const newNames = React.useMemo(
    () => getSourceNames(namesKeyword?.values),
    [namesKeyword]
  );
  const names = useLastValid(newNames, namesKeyword !== undefined) ?? [];
  const states = getSourceStates(names, status?.values);

  return (
    <Section
      title='Cal box'
      name='calbox'
      summary={getCalBoxSummary(
        controller?.values,
        shutterKeyword?.values,
        names,
        status?.values
      )}
      current={[controller, shutterKeyword, status, namesKeyword].every(
        isCurrent
      )}
    >
      <Row label='Shutter'>
        <Button
          size='small'
          disabled={shutter.isRunning}
          onClick={() =>
            void shutter.run(
              getCalShutterCommand(isOpen),
              getVerbMessages(isOpen !== true ? 'open' : 'close')
            )
          }
          sx={{
            minWidth: 76,
            color: getValueColor(
              isCurrent(shutterKeyword) && reportedOpen !== null
            ),
          }}
        >
          {isOpen === null ? 'Unknown' : isOpen ? 'Open' : 'Closed'}
        </Button>
      </Row>

      <Row label='Sources'>
        {names.length === 0 && <Value current={false}>?</Value>}
        {names.map((name, index) => {
          const state = states[index];
          const color =
            state === null ? 'warning.main' : getValueColor(isCurrent(status));
          return (
            <FormControlLabel
              key={`${name}-${index}`}
              label={name}
              sx={{ mr: 0.5, color }}
              control={
                <Checkbox
                  checked={state === true}
                  indeterminate={state === null}
                  disabled={sources.isRunning}
                  onChange={() =>
                    void sources.run(getCalSourceCommand(name, state), {
                      ...getVerbMessages(
                        `${name} ${state !== true ? 'on' : 'off'}`
                      ),
                      failure: `${name} command failed`,
                    })
                  }
                  slotProps={{ input: { 'aria-label': `${name} source` } }}
                  sx={{
                    p: 0.5,
                    color,
                    '&.Mui-checked, &.MuiCheckbox-indeterminate': { color },
                  }}
                />
              }
            />
          );
        })}
      </Row>
    </Section>
  );
}
