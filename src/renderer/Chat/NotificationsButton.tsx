/*
 *  @Author: José Sánchez-Gallego (gallegoj@uw.edu)
 *  @Date: 2026-12-25
 *  @Filename: NotificationsButton.tsx
 *  @License: BSD 3-clause (http://www.opensource.org/licenses/BSD-3-Clause)
 */

import { Bell, BellOff } from 'lucide-react';
import { HeaderIconButton } from 'renderer/components';
import { useStore } from 'renderer/hooks';

export default function NotificationsButton() {
  const [notifications, setNotifications] =
    useStore<boolean>('chat.notifications');

  return (
    <HeaderIconButton
      Icon={notifications ? Bell : BellOff}
      label={notifications ? 'Turn notifications off' : 'Turn notifications on'}
      onClick={() => setNotifications(!notifications)}
    />
  );
}
