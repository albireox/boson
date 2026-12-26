/*
 *  @Author: José Sánchez-Gallego (gallegoj@uw.edu)
 *  @Date: 2026-12-25
 *  @Filename: useChatStatus.ts
 *  @License: BSD 3-clause (http://www.opensource.org/licenses/BSD-3-Clause)
 */

import React from 'react';
import { type ChatStatus, watchChatStatus } from 'renderer/api';

/** The unread messages, and where the chat is, or `null` if it is not known yet. */
export default function useChatStatus() {
  const [status, setStatus] = React.useState<ChatStatus | null>(null);

  React.useEffect(() => watchChatStatus(setStatus), []);

  return status;
}
