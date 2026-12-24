/*
 *  @Author: José Sánchez-Gallego (gallegoj@uw.edu)
 *  @Date: 2022-11-24
 *  @Filename: WrapButton.tsx
 *  @License: BSD 3-clause (http://www.opensource.org/licenses/BSD-3-Clause)
 */

import { WrapText } from 'lucide-react';
import { HeaderIconButton } from 'renderer/Components';
import { useLogConfig } from '../hooks';

export default function WrapButton() {
  const { config, toggleWrap } = useLogConfig();

  return (
    <HeaderIconButton
      label='Wrap lines'
      Icon={WrapText}
      active={config.wrap}
      aria-pressed={config.wrap}
      onClick={toggleWrap}
    />
  );
}
