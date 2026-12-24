/*
 *  @Author: José Sánchez-Gallego (gallegoj@uw.edu)
 *  @Date: 2022-11-24
 *  @Filename: ReplyCodeButton.tsx
 *  @License: BSD 3-clause (http://www.opensource.org/licenses/BSD-3-Clause)
 */

import { CodeXml } from 'lucide-react';
import { BosonIconMenu, BosonMenuItem } from 'renderer/components';
import { useLogConfig } from '../useLogConfig';

const CODES = ['Debug', 'Info', 'Warning', 'Error'];

export default function ReplyCodeButton() {
  const { config, toggleCode } = useLogConfig();

  return (
    <BosonIconMenu name='replyCodeButton' label='Reply codes' Icon={CodeXml}>
      {CODES.map((code) => (
        <BosonMenuItem
          key={code}
          text={code}
          checked={config.codes.has(code.toLowerCase()[0])}
          onSelect={toggleCode}
        />
      ))}
    </BosonIconMenu>
  );
}
