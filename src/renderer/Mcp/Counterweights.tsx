/*
 *  @Author: José Sánchez-Gallego (gallegoj@uw.edu)
 *  @Date: 2026-12-24
 *  @Filename: Counterweights.tsx
 *  @License: BSD 3-clause (http://www.opensource.org/licenses/BSD-3-Clause)
 */

import { Field, Value } from 'renderer/components';
import { isProblem } from 'renderer/components/tones';
import type { Counterweight } from './status';

interface CounterweightsProps {
  counterweights: readonly Counterweight[];
}

/** Only their positions, since they are moved by hand. */
export default function Counterweights(props: CounterweightsProps) {
  return (
    <Field label='Counterweights'>
      {props.counterweights.map(({ id, position, tone, text }) => (
        <span key={id} title={`Counterweight ${id}: ${text}`}>
          <Value severity={isProblem(tone) ? tone : undefined}>
            {position ?? '?'}
          </Value>
        </span>
      ))}
    </Field>
  );
}
