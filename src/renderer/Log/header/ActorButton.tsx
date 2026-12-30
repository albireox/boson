/*
 *  @Author: José Sánchez-Gallego (gallegoj@uw.edu)
 *  @Date: 2022-11-24
 *  @Filename: ActorButton.tsx
 *  @License: BSD 3-clause (http://www.opensource.org/licenses/BSD-3-Clause)
 */

import { Divider } from '@mui/material';
import { ListFilter } from 'lucide-react';
import { BosonIconMenu, BosonMenuItem } from 'renderer/components';
import { useKeyword } from 'renderer/hooks';
import { getActors } from '../actors';
import { useSeenActors } from '../replies';
import { useLogConfig } from '../useLogConfig';

export default function ActorButton() {
  const seen = useSeenActors();
  // The hub sends it again when an actor connects or disconnects.
  const connected = useKeyword('hub.Actors');

  const { config, toggleActor, clearActors } = useLogConfig();

  const actors = getActors(connected, seen, config.actors);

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
