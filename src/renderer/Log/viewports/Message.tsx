/*
 *  @Author: José Sánchez-Gallego (gallegoj@uw.edu)
 *  @Date: 2022-11-23
 *  @Filename: Message.tsx
 *  @License: BSD 3-clause (http://www.opensource.org/licenses/BSD-3-Clause)
 */

import type { SxProps, Theme } from '@mui/material';
import React from 'react';
import Highlighter from 'react-highlight-words';
import type { Reply } from 'renderer/api';
import { isValidRegEx } from '../filter';

/** In pixels and an integer, so that the list can calculate the exact heights. */
export const MESSAGE_LINE_HEIGHT = 20;

/**
 * The style of the messages. It is set in the element that contains them, and not in each
 * one, which is slower when many arrive.
 */
export function getMessageStyle(wrap: boolean) {
  return {
    m: 0,
    pl: '2em',
    textIndent: '-2em',
    fontFamily: 'fontFamilyMono',
    fontSize: 13,
    lineHeight: `${MESSAGE_LINE_HEIGHT}px`,
    // Show the text as it was received, without joining characters such as ->.
    fontVariantLigatures: 'none',
    WebkitUserSelect: 'text',
    whiteSpace: wrap ? 'normal' : 'nowrap',
    overflowWrap: wrap ? 'anywhere' : 'normal',
  } satisfies SxProps<Theme>;
}

export interface MessageProps {
  reply: Reply;
  theme: Theme;
  searchText: string | null;
  searchUseRegEx: boolean;
  /** Which commands to highlight when they start or end: `all`, `mine`, or `none`. */
  highlightCommands: string;
}

function getMessageColor(
  theme: Theme,
  reply: Reply,
  highlightCommands: string
) {
  const highlight =
    highlightCommands === 'all' || (highlightCommands === 'mine' && reply.mine);

  switch (reply.code) {
    // Actors mark the start of the commands as internal, which are hidden by default.
    case 's':
    case '>':
      return highlight ? theme.palette.info.main : undefined;
    case ':':
      return highlight ? theme.palette.success.main : undefined;
    case 'e':
    case 'f':
    case '!':
      return theme.palette.error.main;
    case 'w':
      return theme.palette.warning.main;
    case 'd':
      return theme.palette.text.disabled;
    default:
      return undefined;
  }
}

function formatDate(date: number) {
  return new Date(date).toISOString().slice(11, 19);
}

export default React.memo(function Message(props: MessageProps) {
  const { reply, theme, searchText, searchUseRegEx, highlightCommands } = props;

  const text = `${formatDate(reply.date)} ${reply.text}`;

  return (
    <p style={{ color: getMessageColor(theme, reply, highlightCommands) }}>
      {searchText ? (
        <Highlighter
          searchWords={[searchText]}
          autoEscape={!searchUseRegEx || !isValidRegEx(searchText)}
          textToHighlight={text}
        />
      ) : (
        text
      )}
    </p>
  );
});
