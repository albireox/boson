/*
 *  @Author: José Sánchez-Gallego (gallegoj@uw.edu)
 *  @Date: 2022-11-21
 *  @Filename: CommandInput.tsx
 *  @License: BSD 3-clause (http://www.opensource.org/licenses/BSD-3-Clause)
 */

import {
  Alert,
  Box,
  IconButton,
  Menu,
  MenuItem,
  type MenuProps,
  OutlinedInput,
  Snackbar,
  Tooltip,
} from '@mui/material';
import { CornerDownLeft, History } from 'lucide-react';
import React from 'react';
import { sendCommand as send } from 'renderer/api';
import type { MessageViewportHandle } from './viewports/MessageViewport';

/** The number of commands in the history menu. */
const MAX_MENU_COMMANDS = 10;

const EMPTY_INPUT = { value: '', isInvalid: false };

interface HistoryMenuProps extends MenuProps {
  commands: string[];
  onItemClick?: (event: React.MouseEvent<HTMLLIElement, MouseEvent>) => void;
}

function HistoryMenu(props: HistoryMenuProps) {
  const { commands, onItemClick, ...rest } = props;
  return (
    <Menu {...rest}>
      {commands.length > 0 ? (
        commands.map((command, index) => (
          <MenuItem
            data-command={command}
            key={`history-menu-item-${index}`}
            onClick={onItemClick}
          >
            {command}
          </MenuItem>
        ))
      ) : (
        <MenuItem disabled>No commands</MenuItem>
      )}
    </Menu>
  );
}

interface CommandInputProps {
  /** The selected tab. */
  tabId: number;
  /** The commands sent from that tab, newest first. */
  history: readonly string[];
  onSend: (command: string) => void;
  viewportRef?: React.RefObject<MessageViewportHandle | null>;
}

/** The input is the same for all the tabs, but each one has its own history. */
export default function CommandInput(props: CommandInputProps) {
  const { tabId, history, onSend, viewportRef } = props;

  // It is invalid if the command that it has was rejected, until it changes.
  const [{ value, isInvalid }, setInput] = React.useState(EMPTY_INPUT);
  const setValue = React.useCallback(
    (text: string) => setInput({ value: text, isInvalid: false }),
    []
  );

  const [error, setError] = React.useState<string | null>(null);

  // The position in the history, from one. Zero is the empty input after the last command.
  const [historyIndex, setHistoryIndex] = React.useState(0);
  const [historyTab, setHistoryTab] = React.useState(tabId);
  if (historyTab !== tabId) {
    setHistoryTab(tabId);
    setHistoryIndex(0);
  }

  const textRef = React.useRef<HTMLInputElement>(null);

  const [historyMenuAnchor, setHistoryMenuAnchor] =
    React.useState<null | HTMLElement>(null);

  const open = Boolean(historyMenuAnchor);
  const handleClick = (event: React.MouseEvent<HTMLButtonElement>) => {
    setHistoryMenuAnchor(event.currentTarget);
  };

  const closeHistoryMenu = React.useCallback(() => {
    setHistoryMenuAnchor(null);
  }, []);

  const handleChange = (event: React.ChangeEvent<HTMLInputElement>) =>
    setValue(event.target.value);

  const sendCommand = React.useCallback(
    (command: string) => {
      onSend(command);
      setInput(EMPTY_INPUT);
      setError(null);

      const reject = (reason: string) => {
        setError(reason);
        // Unless the user is already writing another one.
        setInput((current) =>
          current.value ? current : { value: command, isInvalid: true }
        );
      };

      // If the actor fails the command the reason is in the log.
      send(command)
        .then((result) => {
          if (!result.error) return;
          const reason = `${command}: ${result.error}`;
          if (result.rejected) reject(reason);
          // It is not known what happened with it, for example because the connection was
          // lost, so do not write it again in the input.
          else setError(reason);
        })
        // It was not sent.
        .catch((reason: unknown) => reject(String(reason)));
      setHistoryIndex(0);
      viewportRef?.current?.gotoBottom();
    },
    [onSend, viewportRef]
  );

  const handleCommand = React.useCallback(() => {
    if (value.trim().length > 0) {
      sendCommand(value);
    } else {
      viewportRef?.current?.gotoBottom();
    }
  }, [value, sendCommand, viewportRef]);

  const handleKeyPress = React.useCallback(
    (event: React.KeyboardEvent) => {
      if (event.key === 'Enter') {
        handleCommand();
      } else if (event.key === 'ArrowUp') {
        const newIndex = historyIndex + 1;
        if (newIndex <= history.length) {
          setValue(history[newIndex - 1]);
          setHistoryIndex(newIndex);
        }
      } else if (event.key === 'ArrowDown') {
        if (historyIndex > 0) {
          const newIndex = historyIndex - 1;
          setValue(newIndex === 0 ? '' : history[newIndex - 1]);
          setHistoryIndex(newIndex);
        }
      }
      if ((event.key === 'ArrowDown' || event.key === 'ArrowUp') && textRef) {
        setTimeout(() => {
          const selection = textRef.current?.value.length ?? 0;
          textRef.current?.setSelectionRange(selection, selection);
        }, 10);
      }
    },
    [handleCommand, history, historyIndex, setValue]
  );

  const handleMenuClick = (
    event: React.MouseEvent<HTMLLIElement, MouseEvent>
  ) => {
    closeHistoryMenu();
    const { command } = event.currentTarget.dataset;
    if (command && command !== '') sendCommand(command);
  };

  return (
    <Box sx={{ flexShrink: 0 }}>
      <OutlinedInput
        onChange={handleChange}
        onKeyDown={handleKeyPress}
        sx={{
          height: 48,
          px: 1,
          borderRadius: 1.5,
          bgcolor: 'background.paper',
          '& .MuiOutlinedInput-input': {
            px: 1,
            fontVariantLigatures: 'none',
          },
        }}
        value={value}
        error={isInvalid}
        fullWidth
        autoFocus
        inputRef={textRef}
        placeholder='Send command (e.g., hal status)'
        startAdornment={
          <Tooltip title='Last commands'>
            <IconButton onClick={handleClick}>
              <History size={17} strokeWidth={1.75} />
            </IconButton>
          </Tooltip>
        }
        endAdornment={
          <Tooltip title='Send'>
            <IconButton
              onClick={handleCommand}
              sx={{
                p: 1,
                color: 'primary.contrastText',
                bgcolor: value.trim() ? 'primary.main' : 'text.disabled',
                '&:hover': {
                  color: 'primary.contrastText',
                  bgcolor: 'primary.main',
                },
              }}
            >
              <CornerDownLeft size={16} />
            </IconButton>
          </Tooltip>
        }
      />
      <HistoryMenu
        open={open}
        anchorEl={historyMenuAnchor}
        onClose={closeHistoryMenu}
        onItemClick={handleMenuClick}
        commands={history.slice(0, MAX_MENU_COMMANDS).reverse()}
      />
      <Snackbar
        open={error !== null}
        autoHideDuration={5000}
        onClose={(_, reason) => reason !== 'clickaway' && setError(null)}
        sx={{ mb: 7 }}
      >
        <Alert severity='error'>{error}</Alert>
      </Snackbar>
    </Box>
  );
}
