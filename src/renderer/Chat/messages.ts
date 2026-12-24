/*
 *  @Author: José Sánchez-Gallego (gallegoj@uw.edu)
 *  @Date: 2026-12-24
 *  @Filename: messages.ts
 *  @License: BSD 3-clause (http://www.opensource.org/licenses/BSD-3-Clause)
 */

import type { Keyword } from 'renderer/api';
import { getString } from 'renderer/keywords';

export interface Message {
  id: number;
  /** UNIX time, in milliseconds. */
  date: number;
  author: string;
  text: string;
  mine: boolean;
}

export interface GroupedMessage extends Message {
  /** Whether it is the first or last of several messages of the same author. */
  first: boolean;
  last: boolean;
}

/** The command that sends a message. The actor takes all the text literally. */
export function getMessageCommand(text: string) {
  return `msg ${text}`;
}

/** A command cannot have more than one line. */
export function toSingleLine(text: string) {
  return text.replace(/[\r\n]+/g, ' ');
}

/**
 * The name of a user, from the commander (`APO.Jose` in Tron, `Jose-boson-1a2b3c4d.msg`
 * for boson in RabbitMQ) or from the user in the connection status.
 */
export function getUserName(commander: string) {
  const boson = /^(.+)-boson-[0-9a-f]{8}\.[^.]+$/.exec(commander);
  return boson ? boson[1] : commander.slice(commander.lastIndexOf('.') + 1);
}

/** The date in the keyword is in UTC, but does not say so. */
function parseDate(value: string | undefined) {
  if (!value) return NaN;
  return Date.parse(/(Z|[+-]\d\d:?\d\d)$/.test(value) ? value : `${value}Z`);
}

/** The messages in the values of `msg.msg`, oldest first. */
export function parseMessages(history: readonly Keyword[], user: string) {
  const myName = getUserName(user);

  const messages: Message[] = [];
  for (const keyword of history) {
    const text = getString(keyword, 1);
    if (!text) continue;

    const author = getUserName(keyword.commander ?? '') || '?';
    const date = parseDate(getString(keyword, 0));
    messages.push({
      id: keyword.id,
      date: Number.isNaN(date) ? keyword.date : date,
      author,
      text,
      mine: author === myName,
    });
  }

  return messages.sort((a, b) => a.date - b.date || a.id - b.id);
}

export function groupMessages(messages: readonly Message[]): GroupedMessage[] {
  return messages.map((message, index) => ({
    ...message,
    first: messages[index - 1]?.author !== message.author,
    last: messages[index + 1]?.author !== message.author,
  }));
}
