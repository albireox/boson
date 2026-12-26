/*
 *  @Author: José Sánchez-Gallego (gallegoj@uw.edu)
 *  @Date: 2026-12-25
 *  @Filename: CountField.tsx
 *  @License: BSD 3-clause (http://www.opensource.org/licenses/BSD-3-Clause)
 */

import { Box, Button } from '@mui/material';
import React from 'react';
import ChangeNotice from './ChangeNotice';
import { parseCount } from './commands';
import { Field } from './Fields';

interface CountFieldProps {
  value: string;
  onChange: (value: string) => void;
  /** The macro is running, so changing the count sends a command. */
  isRunning: boolean;
  /** Changes the count of the running macro. Returns whether it succeeded. */
  onModify: (count: string) => Promise<boolean>;
}

/**
 * The number of exposures. While the macro is running it is only sent with Enter or the
 * button, and discarded when leaving the input.
 */
export default function CountField(props: CountFieldProps) {
  const { value, onChange, isRunning, onModify } = props;
  // What the user is typing while the macro runs.
  const [draft, setDraft] = React.useState<string | null>(null);
  const [isSending, setIsSending] = React.useState(false);
  const [sent, setSent] = React.useState<string | null>(null);

  if (!isRunning && draft !== null) setDraft(null);
  const count = draft === null ? null : parseCount(draft);

  const modify = async () => {
    if (!isRunning || count === null || isSending) return;
    setIsSending(true);
    const succeeded = await onModify(count);
    setIsSending(false);
    setDraft(null);
    if (succeeded) {
      onChange(count);
      setSent(count);
    }
  };

  return (
    <Box
      sx={{ display: 'flex', gap: 1 }}
      onBlur={({ currentTarget, target, relatedTarget }) => {
        // Not when going to the button, or to another window.
        if (currentTarget.contains(relatedTarget)) return;
        if (document.activeElement === target) return;
        if (!isSending) setDraft(null);
      }}
    >
      <Field
        label='Count'
        type='number'
        value={draft ?? value}
        onChange={isRunning ? setDraft : onChange}
        onKeyDown={(event) => {
          if (event.key === 'Enter') void modify();
          if (event.key === 'Escape') setDraft(null);
        }}
        error={draft !== null && count === null}
        disabled={isSending}
        width={104}
      />
      {draft !== null && (
        <Button
          variant='contained'
          disabled={count === null}
          loading={isSending}
          // Keep the focus in the input, which otherwise would lose what was typed.
          onMouseDown={(event) => event.preventDefault()}
          onClick={() => void modify()}
        >
          Set
        </Button>
      )}
      <ChangeNotice
        text={sent && `Expose count is now ${sent}`}
        onClose={() => setSent(null)}
      />
    </Box>
  );
}
