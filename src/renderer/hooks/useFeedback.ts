/*
 *  @Author: José Sánchez-Gallego (gallegoj@uw.edu)
 *  @Date: 2026-12-24
 *  @Filename: useFeedback.ts
 *  @License: BSD 3-clause (http://www.opensource.org/licenses/BSD-3-Clause)
 */

import React from 'react';

export interface ConfirmOptions {
  title: string;
  message: React.ReactNode;
  /** The text of the button to continue. */
  accept?: string;
  /** The text of the button to not continue. */
  cancel?: string;
}

export interface SendOptions {
  /** Also show an error if the actor fails the command, if nothing else would show it. */
  showFailure?: boolean;
}

export interface Feedback {
  /** Asks the user. Resolves to `false` if they cancel or close the dialog. */
  confirm: (options: ConfirmOptions) => Promise<boolean>;
  /** Shows an error at the bottom of the window. */
  showError: (error: unknown) => void;
  /**
   * Sends a command and waits until it is done. Returns whether it succeeded. If it could
   * not be sent, for example because there is no connection, it also shows the error.
   */
  send: (command: string, options?: SendOptions) => Promise<boolean>;
}

export const FeedbackContext = React.createContext<Feedback | null>(null);

export default function useFeedback() {
  const feedback = React.useContext(FeedbackContext);
  if (!feedback) throw new Error('missing FeedbackProvider');
  return feedback;
}
