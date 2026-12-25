/*
 *  @Author: José Sánchez-Gallego (gallegoj@uw.edu)
 *  @Date: 2026-12-25
 *  @Filename: useProfiles.ts
 *  @License: BSD 3-clause (http://www.opensource.org/licenses/BSD-3-Clause)
 */

import { connect, store } from 'renderer/api';
import { completeProfile, type Profile } from 'renderer/profile';
import useFeedback from './useFeedback';
import useStore from './useStore';

/** The connection profiles, and a function to connect with one of them. */
export default function useProfiles() {
  const [stored] = useStore<Record<string, Partial<Profile>>>('profiles');
  const [current] = useStore<string>('connection.name');
  const { showError } = useFeedback();

  const profiles = Object.fromEntries(
    Object.entries(stored).map(([name, profile]) => [
      name,
      completeProfile(profile),
    ])
  );

  /**
   * Replaces the current connection, with the saved password if there is one. Resolves
   * when it starts to connect, and not when it is connected.
   */
  const connectWith = async (name: string) => {
    store.set('connection', { name, ...profiles[name] });
    await connect().catch(showError);
  };

  return { profiles, current, connectWith };
}
