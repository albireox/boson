/*
 *  @Author: José Sánchez-Gallego (gallegoj@uw.edu)
 *  @Date: 2026-12-25
 *  @Filename: NewTabButton.tsx
 *  @License: BSD 3-clause (http://www.opensource.org/licenses/BSD-3-Clause)
 */

import { Plus } from 'lucide-react';
import { HeaderIconButton } from 'renderer/components';

export default function NewTabButton({ onClick }: { onClick: () => void }) {
  return <HeaderIconButton label='New tab' Icon={Plus} onClick={onClick} />;
}
