/*
 *  @Author: José Sánchez-Gallego (gallegoj@uw.edu)
 *  @Date: 2022-11-24
 *  @Filename: ResetButton.tsx
 *  @License: BSD 3-clause (http://www.opensource.org/licenses/BSD-3-Clause)
 */

import { RotateCcw } from 'lucide-react';
import { HeaderIconButton } from 'renderer/components';
import { useLogConfig } from '../useLogConfig';

export default function ResetButton() {
  const { reset } = useLogConfig();

  return (
    <HeaderIconButton label='Reset settings' Icon={RotateCcw} onClick={reset} />
  );
}
