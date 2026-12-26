/*
 *  @Author: José Sánchez-Gallego (gallegoj@uw.edu)
 *  @Date: 2022-11-24
 *  @Filename: ActorButton.tsx
 *  @License: BSD 3-clause (http://www.opensource.org/licenses/BSD-3-Clause)
 */

import { Divider } from '@mui/material';
import { ListFilter } from 'lucide-react';
import { BosonIconMenu, BosonMenuItem } from 'renderer/components';
import { useLogConfig } from '../useLogConfig';
import { useActors } from '../replies';

export default function ActorButton() {
  const seen = useActors();

  const { config, toggleActor, clearActors } = useLogConfig();

  // Include the selected actors even if they have not said anything.
  const actors = Array.from(new Set([...seen, ...config.actors])).sort();

  return (
    <BosonIconMenu
      name='actorButton'
      label='Actors'
      Icon={ListFilter}
      active={config.actors.size > 0}
    >
      <BosonMenuItem text='All actors' onSelect={clearActors} />
      <Divider sx={{ my: '4px !important' }} />
      {actors.map((actor) => (
        <BosonMenuItem
          key={actor}
          text={actor}
          checked={config.actors.has(actor)}
          onSelect={toggleActor}
        />
      ))}
    </BosonIconMenu>
  );
}
