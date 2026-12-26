/*
 *  @Author: José Sánchez-Gallego (gallegoj@uw.edu)
 *  @Date: 2022-11-23
 *  @Filename: useLogConfig.ts
 *  @License: BSD 3-clause (http://www.opensource.org/licenses/BSD-3-Clause)
 */

import React from 'react';
import LogConfigContext from './LogConfigContext';

export function useLogConfig() {
  return React.useContext(LogConfigContext);
}
