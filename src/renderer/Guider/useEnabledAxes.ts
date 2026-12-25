/*
 *  @Author: José Sánchez-Gallego (gallegoj@uw.edu)
 *  @Date: 2026-12-24
 *  @Filename: useEnabledAxes.ts
 *  @License: BSD 3-clause (http://www.opensource.org/licenses/BSD-3-Clause)
 */

import React from 'react';
import { useFeedback, useKeyword } from 'renderer/hooks';
import { getStrings } from 'renderer/keywords';

/** Wait for other changes before sending the command, in milliseconds. */
const DELAY = 2000;

/** The axes to which the guider applies corrections, and a function to change them. */
export default function useEnabledAxes() {
  const { send } = useFeedback();
  const keyword = useKeyword('cherno.enabled_axes');
  const enabled = getStrings(keyword);
  /** What the user has selected, until the guider confirms it. */
  const [selected, setSelected] = React.useState<string[] | null>(null);

  const sendAxes = React.useEffectEvent(async (axes: string[]) => {
    const hasChanged =
      axes.length !== enabled.length ||
      axes.some((axis) => !enabled.includes(axis));
    if (hasChanged) await send(`cherno set axes ${axes.join(' ')}`);
    // Unless the user has changed them again.
    setSelected((current) => (current === axes ? null : current));
  });

  React.useEffect(() => {
    if (!selected) return undefined;
    const timeout = setTimeout(() => void sendAxes(selected), DELAY);
    return () => clearTimeout(timeout);
  }, [selected]);

  const axes = selected ?? enabled;
  const toggle = (axis: string) =>
    setSelected(
      axes.includes(axis)
        ? axes.filter((name) => name !== axis)
        : [...axes, axis]
    );

  return { axes, toggle, isKnown: keyword !== undefined };
}
