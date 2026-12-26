/*
 *  @Author: José Sánchez-Gallego (gallegoj@uw.edu)
 *  @Date: 2026-12-25
 *  @Filename: useCopy.ts
 *  @License: BSD 3-clause (http://www.opensource.org/licenses/BSD-3-Clause)
 */

import React from 'react';
import useFeedback from './useFeedback';

/** For how long to show that the text has been copied, in milliseconds. */
const COPIED_TIME = 1500;

/** Whether a text has just been copied, and a function to copy it. */
export default function useCopy(text: string | undefined) {
  const { showError } = useFeedback();
  // The last text that was copied, until the message disappears.
  const [copied, setCopied] = React.useState<string | null>(null);

  React.useEffect(() => {
    if (copied === null) return undefined;
    const timer = window.setTimeout(() => setCopied(null), COPIED_TIME);
    return () => window.clearTimeout(timer);
  }, [copied]);

  const copy = () => {
    if (!text) return;
    navigator.clipboard
      .writeText(text)
      .then(() => setCopied(text))
      .catch(showError);
  };

  return [copied !== null && copied === text, copy] as const;
}
