/*
 *  @Author: José Sánchez-Gallego (gallegoj@uw.edu)
 *  @Date: 2022-11-18
 *  @Filename: ProfileType.ts
 *  @License: BSD 3-clause (http://www.opensource.org/licenses/BSD-3-Clause)
 */

import type { ConnectionSettings } from 'renderer/api';

/** The exchange is the same for all the profiles. */
type ProfileType = Omit<ConnectionSettings, 'exchange'>;

export default ProfileType;
