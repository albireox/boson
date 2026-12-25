/*
 *  @Author: José Sánchez-Gallego (gallegoj@uw.edu)
 *  @Date: 2026-12-25
 *  @Filename: CommandText.tsx
 *  @License: BSD 3-clause (http://www.opensource.org/licenses/BSD-3-Clause)
 */

import { Box, Typography } from '@mui/material';
import { Check, Copy } from 'lucide-react';
import React from 'react';
import { useFeedback } from 'renderer/hooks';
import HeaderIconButton from './HeaderIconButton';

/** For how long to show that the command has been copied, in milliseconds. */
const COPIED_TIME = 1500;

interface CommandTextProps {
  /** What it is, for the screen readers. */
  label: string;
  /** Several if the form sends them one after the other. They go one in each line. */
  command: string | readonly string[] | undefined;
  /** What to show if there is no command. */
  placeholder: string;
}

/** The command that a form sends, in a box with a button to copy it. */
export default function CommandText(props: CommandTextProps) {
  const { label, placeholder } = props;
  const command =
    typeof props.command === 'string'
      ? props.command
      : props.command?.join('\n');
  const { showError } = useFeedback();
  // The last command that was copied, until the message disappears.
  const [copied, setCopied] = React.useState<string | null>(null);

  React.useEffect(() => {
    if (copied === null) return undefined;
    const timer = window.setTimeout(() => setCopied(null), COPIED_TIME);
    return () => window.clearTimeout(timer);
  }, [copied]);

  const isCopied = copied !== null && copied === command;
  const copy = () => {
    if (!command) return;
    navigator.clipboard
      .writeText(command)
      .then(() => setCopied(command))
      .catch(showError);
  };

  return (
    <Box
      sx={{
        display: 'flex',
        alignItems: 'center',
        gap: 1,
        minHeight: 36,
        pl: 1.5,
        pr: 0.5,
        py: 0.25,
        border: 1,
        borderColor: 'divider',
        borderRadius: 1,
        bgcolor: 'background.default',
      }}
    >
      <Typography
        variant='caption'
        component='div'
        aria-label={label}
        sx={{
          flexGrow: 1,
          minWidth: 0,
          overflowWrap: 'anywhere',
          whiteSpace: 'pre-wrap',
          color: command ? 'text.primary' : 'text.secondary',
          userSelect: 'text',
        }}
      >
        {command || placeholder}
      </Typography>
      {command && (
        <HeaderIconButton
          Icon={isCopied ? Check : Copy}
          label={isCopied ? 'Copied' : 'Copy the command'}
          onClick={copy}
        />
      )}
    </Box>
  );
}
