/*
 *  @Author: José Sánchez-Gallego (gallegoj@uw.edu)
 *  @Date: 2026-12-24
 *  @Filename: MessageInput.tsx
 *  @License: BSD 3-clause (http://www.opensource.org/licenses/BSD-3-Clause)
 */

import {
  Box,
  CircularProgress,
  FormHelperText,
  InputAdornment,
  OutlinedInput,
  Popover,
} from '@mui/material';
import { SendHorizontal, Smile } from 'lucide-react';
import React from 'react';
import { HeaderIconButton } from 'renderer/components';
import { useFeedback } from 'renderer/hooks';
import { cleanText, getMessageCommand, isTooLong } from './messages';

const EmojiPicker = React.lazy(() => import('./EmojiPicker'));

export interface MessageInputProps {
  /** The message that the user is writing. */
  value: string;
  onChange: React.Dispatch<React.SetStateAction<string>>;
}

export default function MessageInput({
  value,
  onChange: setValue,
}: MessageInputProps) {
  const { send } = useFeedback();
  const [anchor, setAnchor] = React.useState<HTMLElement | null>(null);
  const inputRef = React.useRef<HTMLTextAreaElement>(null);
  const cursor = React.useRef<number | null>(null);

  const isLong = isTooLong(value);
  const canSend = value.trim() !== '' && !isLong;

  const sendMessage = async () => {
    if (!canSend) return;

    setValue('');
    const sent = await send(getMessageCommand(value));
    // Do not lose the message, unless the user has started another one.
    if (!sent) setValue((current) => current || value);
  };

  const insertEmoji = (emoji: string) => {
    const start = inputRef.current?.selectionStart ?? value.length;
    const end = inputRef.current?.selectionEnd ?? value.length;
    setValue(value.slice(0, start) + emoji + value.slice(end));
    cursor.current = start + emoji.length;
    setAnchor(null);
  };

  const restoreFocus = () => {
    inputRef.current?.focus();
    if (cursor.current !== null) {
      inputRef.current?.setSelectionRange(cursor.current, cursor.current);
      cursor.current = null;
    }
  };

  return (
    <Box sx={{ px: 2, pt: 1, pb: 2 }}>
      <OutlinedInput
        value={value}
        onChange={(event) => setValue(cleanText(event.target.value))}
        onKeyDown={(event) => {
          if (event.key !== 'Enter' || event.nativeEvent.isComposing) return;
          // These add a new line.
          if (event.shiftKey || event.altKey) return;
          event.preventDefault();
          void sendMessage();
        }}
        inputRef={inputRef}
        fullWidth
        autoFocus
        multiline
        maxRows={8}
        error={isLong}
        placeholder='Message'
        // The messages are to read, and not values as in the other inputs.
        sx={{ py: 0.5, px: 0.75, typography: 'body1' }}
        startAdornment={
          <InputAdornment position='start'>
            <HeaderIconButton
              Icon={Smile}
              label='Add an emoji'
              tooltip={false}
              onClick={(event) => setAnchor(event.currentTarget)}
            />
          </InputAdornment>
        }
        endAdornment={
          <InputAdornment position='end'>
            <HeaderIconButton
              Icon={SendHorizontal}
              label='Send'
              disabled={!canSend}
              onClick={() => void sendMessage()}
            />
          </InputAdornment>
        }
      />
      {isLong && (
        <FormHelperText error>
          The message is too long. Send it in several parts.
        </FormHelperText>
      )}
      <Popover
        open={anchor !== null}
        anchorEl={anchor}
        onClose={() => setAnchor(null)}
        disableRestoreFocus
        anchorOrigin={{ vertical: 'top', horizontal: 'left' }}
        transformOrigin={{ vertical: 'bottom', horizontal: 'left' }}
        slotProps={{ transition: { onExited: restoreFocus } }}
      >
        {/* The size is fixed to place the popover before the picker is loaded. */}
        <Box sx={{ width: 354, height: 'min(435px, 100vh - 90px)' }}>
          <React.Suspense fallback={<CircularProgress sx={{ m: 2 }} />}>
            <EmojiPicker onSelect={insertEmoji} />
          </React.Suspense>
        </Box>
      </Popover>
    </Box>
  );
}
