/*
 *  @Author: José Sánchez-Gallego (gallegoj@uw.edu)
 *  @Date: 2022-11-23
 *  @Filename: Message.tsx
 *  @License: BSD 3-clause (http://www.opensource.org/licenses/BSD-3-Clause)
 */

import { type SxProps, type Theme, Typography } from '@mui/material';
import React from 'react';
import Highlighter from 'react-highlight-words';
import type { Reply } from 'renderer/api';
import { isValidRegEx } from '../filter';

const MessageStyle: SxProps = {
  margin: 0,
  padding: 0,
  fontFamily: 'fontFamilyMono',
  fontSize: 13,
  lineHeight: 1.5,
  // Show the text as it was received, without joining characters such as ->.
  fontVariantLigatures: 'none',
  paddingLeft: '2em',
  textIndent: '-2em',
  WebkitUserSelect: 'text',
};

export interface MessageProps {
  reply: Reply;
  theme: Theme;
  searchText: string | null;
  searchUseRegEx: boolean;
  wrap: boolean;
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
  const { reply, theme, searchText, searchUseRegEx, wrap, highlightCommands } =
    props;

  const text = `${formatDate(reply.date)} ${reply.text}`;

  return (
    <Typography
      sx={{
        ...MessageStyle,
        color: getMessageColor(theme, reply, highlightCommands),
        whiteSpace: wrap ? 'normal' : 'nowrap',
        overflowWrap: wrap ? 'anywhere' : 'normal',
      }}
    >
      {searchText ? (
        <Highlighter
          searchWords={[searchText]}
          autoEscape={!searchUseRegEx || !isValidRegEx(searchText)}
          textToHighlight={text}
        />
      ) : (
        text
      )}
    </Typography>
  );
});
