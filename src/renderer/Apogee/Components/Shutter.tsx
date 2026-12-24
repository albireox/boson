/*
 *  @Author: José Sánchez-Gallego (gallegoj@uw.edu)
 *  @Date: 2026-12-24
 *  @Filename: Shutter.tsx
 *  @License: BSD 3-clause (http://www.opensource.org/licenses/BSD-3-Clause)
 */

import { Button, Checkbox } from '@mui/material';
import { useIsCurrent, useKeywords, useObservatory } from 'renderer/hooks';
import { coldShutter, ledControl } from '../commands';
import {
  ALL_LEDS_ON,
  coldShutterOpen,
  ledMask,
  NUMBER_OF_LEDS,
  shutterSummary,
} from '../status';
import useDeviceCommand, { verbMessages } from '../useDeviceCommand';
import useLastValid from '../useLastValid';
import Row from './Row';
import Section from './Section';
import { valueColor } from './Value';

const LED_MESSAGES = {
  running: 'LED command running',
  success: 'LED command finished',
  failure: 'LED command failed',
};

export default function Shutter(props: {
  onMessage: (message: string) => void;
}) {
  const keywords = useKeywords([
    'apogee.shutterIndexer',
    'apogee.shutterLimitSwitch',
    'apogee.shutterLED',
  ]);
  const isCurrent = useIsCurrent();
  // There is no cold shutter at LCO.
  const hasColdShutter = useObservatory() !== 'LCO';

  // The shutter and the LEDs can be commanded at the same time.
  const shutter = useDeviceCommand(props.onMessage);
  const leds = useDeviceCommand(props.onMessage);

  const indexer = keywords['apogee.shutterIndexer'];
  const limits = keywords['apogee.shutterLimitSwitch'];
  const led = keywords['apogee.shutterLED'];

  const reportedOpen = coldShutterOpen(limits?.values);
  const isOpen = useLastValid(reportedOpen, limits !== undefined);
  const reportedMask = ledMask(led?.values);
  const mask = useLastValid(reportedMask, led !== undefined) ?? 0;

  const setLEDs = (newMask: number) =>
    void leds.run(ledControl(newMask), LED_MESSAGES);

  return (
    <Section
      title='Shutter'
      name='shutter'
      summary={shutterSummary(
        indexer?.values,
        limits?.values,
        led?.values,
        hasColdShutter
      )}
      current={isCurrent(indexer)}
    >
      {hasColdShutter && (
        <Row label='Shutter'>
          <Button
            size='small'
            disabled={shutter.isRunning}
            onClick={() =>
              void shutter.run(
                coldShutter(isOpen),
                verbMessages(isOpen !== true ? 'open' : 'close')
              )
            }
            sx={{
              minWidth: 72,
              color: valueColor(isCurrent(limits) && reportedOpen !== null),
            }}
          >
            {isOpen === null ? '?' : isOpen ? 'Open' : 'Closed'}
          </Button>
        </Row>
      )}

      <Row label='LEDs'>
        <span>
          {Array.from({ length: NUMBER_OF_LEDS }, (_, index) => {
            const color = valueColor(isCurrent(led) && reportedMask !== null);
            return (
              <Checkbox
                key={index}
                checked={(mask & (1 << index)) !== 0}
                disabled={leds.isRunning}
                onChange={() => setLEDs(mask ^ (1 << index))}
                slotProps={{ input: { 'aria-label': `LED ${index + 1}` } }}
                sx={{ p: 0.5, color, '&.Mui-checked': { color } }}
              />
            );
          })}
        </span>
        <Button
          size='small'
          disabled={leds.isRunning}
          onClick={() => setLEDs(0)}
        >
          All off
        </Button>
        <Button
          size='small'
          disabled={leds.isRunning}
          onClick={() => setLEDs(ALL_LEDS_ON)}
        >
          All on
        </Button>
      </Row>
    </Section>
  );
}
