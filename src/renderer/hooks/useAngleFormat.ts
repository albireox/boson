/*
 *  @Author: José Sánchez-Gallego (gallegoj@uw.edu)
 *  @Date: 2026-12-25
 *  @Filename: useAngleFormat.ts
 *  @License: BSD 3-clause (http://www.opensource.org/licenses/BSD-3-Clause)
 */

import type { AngleFormat } from 'renderer/tcc';
import useStore from './useStore';

/** How the user wants to see the coordinates. */
export default function useAngleFormat(): AngleFormat {
  const [raUnits] = useStore<AngleFormat['raUnits']>('interface.raUnits');
  const [style] = useStore<AngleFormat['style']>('interface.angleStyle');
  return { raUnits, style };
}
