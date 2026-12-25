/*
 *  @Author: José Sánchez-Gallego (gallegoj@uw.edu)
 *  @Date: 2026-12-24
 *  @Filename: index.tsx
 *  @License: BSD 3-clause (http://www.opensource.org/licenses/BSD-3-Clause)
 */

// An example of an external script, which pings the TCC several times.

import { defineScript, Field, Panel, useKeyword, Value } from 'boson-script';

function View() {
  const position = useKeyword('tcc.axePos');
  return (
    <Panel title='TCC'>
      <Field label='Axes'>
        <Value>{position.length > 0 ? position.join(', ') : 'Unknown'}</Value>
      </Field>
    </Panel>
  );
}

export default defineScript({
  parameters: {
    times: { label: 'Times', default: 3, min: 1, max: 100, integer: true },
    pause: { label: 'Pause', default: 1, min: 0, max: 60, unit: 's' },
  },
  View,
  async run({ send, sleep, log }, { times, pause }) {
    for (let time = 1; time <= times; time += 1) {
      log(`Ping ${time} of ${times}`);
      await send('tcc ping');
      if (time < times) await sleep(pause * 1000);
    }
  },
});
