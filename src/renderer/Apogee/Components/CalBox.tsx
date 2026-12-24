/*
 *  @Author: José Sánchez-Gallego (gallegoj@uw.edu)
 *  @Date: 2026-12-24
 *  @Filename: CalBox.tsx
 *  @License: BSD 3-clause (http://www.opensource.org/licenses/BSD-3-Clause)
 */

import { Button, Checkbox, FormControlLabel } from '@mui/material';
import React from 'react';
import { useIsCurrent, useKeywords } from 'renderer/hooks';
import { calShutter, calSource } from '../commands';
import { calBoxSummary, sourceNames, sourceStates } from '../status';
import useDeviceCommand, { verbMessages } from '../useDeviceCommand';
import useLastValid from '../useLastValid';
import { toBoolean } from '../values';
import Row from './Row';
import Section from './Section';
import Value, { valueColor } from './Value';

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
    () => sourceNames(namesKeyword?.values),
    [namesKeyword]
  );
  const names = useLastValid(newNames, namesKeyword !== undefined) ?? [];
  const states = sourceStates(names, status?.values);

  return (
    <Section
      title='Cal box'
      name='calbox'
      summary={calBoxSummary(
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
              calShutter(isOpen),
              verbMessages(isOpen !== true ? 'open' : 'close')
            )
          }
          sx={{
            minWidth: 72,
            color: valueColor(
              isCurrent(shutterKeyword) && reportedOpen !== null
            ),
          }}
        >
          {isOpen === null ? '?' : isOpen ? 'Open' : 'Closed'}
        </Button>
      </Row>

      <Row label='Sources'>
        {names.length === 0 && <Value current={false}>?</Value>}
        {names.map((name, index) => {
          const state = states[index];
          const color =
            state === null ? 'warning.main' : valueColor(isCurrent(status));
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
                    void sources.run(calSource(name, state), {
                      ...verbMessages(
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
