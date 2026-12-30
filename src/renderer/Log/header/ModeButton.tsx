/*
 *  @Author: José Sánchez-Gallego (gallegoj@uw.edu)
 *  @Date: 2026-12-30
 *  @Filename: ModeButton.tsx
 *  @License: BSD 3-clause (http://www.opensource.org/licenses/BSD-3-Clause)
 */

import { SquareTerminal } from 'lucide-react';
import { BosonIconMenu, BosonMenuItem } from 'renderer/components';
import { MODE_LABELS, MODES } from '../modes';
import { useLogConfig } from '../useLogConfig';

/** Selects whether to show everything or only what belongs to a command. */
export default function ModeButton() {
  const { config, setMode } = useLogConfig();

  return (
    <BosonIconMenu
      name='modeButton'
      label='Messages to show'
      Icon={SquareTerminal}
      active={config.mode !== 'all'}
    >
      {MODES.map((mode) => (
        <BosonMenuItem
          key={mode}
          role='menuitemradio'
          text={MODE_LABELS[mode]}
          checked={config.mode === mode}
          onSelect={() => setMode(mode)}
        />
      ))}
    </BosonIconMenu>
  );
}
