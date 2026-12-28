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
  /** Whether it is the first or last of several messages in a row of the same author. */
  first: boolean;
  last: boolean;
}

/**
 * The hub ignores what is after a new line in a command (`ASCIICmdDecoder.py` in Tron), so
 * they are sent as vertical tabs, as STUI does (`encodeMsg` in `MessageWindow.py`).
 */
const NEW_LINE = '\v';

/**
 * The hub reads and writes 4096 bytes at a time (`IOHandler.py` in Tron). A longer message
 * can lose characters, or close the connection, if they are not ASCII. This leaves space
 * for the rest of the command and of the reply.
 */
const MAX_BYTES = 3800;

/** After a pause longer than this the messages of an author start a new group, in ms. */
const GROUP_PAUSE = 5 * 60 * 1000;

/** The command that sends a message. The actor takes all the text literally. */
export function getMessageCommand(text: string) {
  return `msg ${text.trim().replaceAll('\n', NEW_LINE)}`;
}

/** Uses the same character for all the new lines, and removes those of control. */
export function cleanText(text: string) {
  return text
    .replace(/\r\n|[\r\v\f\u0085\u2028\u2029]/g, '\n')
    .replace(/[^\P{Cc}\n\t]/gu, '');
}

/** Whether the hub may not be able to send a message. */
export function isTooLong(text: string) {
  // The hub adds a backslash before these.
  const escaped = text.trim().replace(/["\\]/g, '\\$&');
  return new TextEncoder().encode(escaped).length > MAX_BYTES;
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
    const text = cleanText(getString(keyword, 1) ?? '').trimEnd();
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

function isSameGroup(previous?: Message, next?: Message) {
  return (
    previous !== undefined &&
    next !== undefined &&
    previous.author === next.author &&
    next.date - previous.date <= GROUP_PAUSE
  );
}

/** Groups the messages, oldest first, of the same author without a long pause. */
export function groupMessages(messages: readonly Message[]): GroupedMessage[] {
  return messages.map((message, index) => ({
    ...message,
    first: !isSameGroup(messages[index - 1], message),
    last: !isSameGroup(message, messages[index + 1]),
  }));
}

export function formatMessageTime(date: number) {
  return `${new Date(date).toISOString().slice(11, 16)} UTC`;
}

export interface TextPart {
  text: string;
  isLink: boolean;
}

/** Separates the links in a message from the rest of the text. */
export function splitLinks(text: string): TextPart[] {
  const parts: TextPart[] = [];
  let end = 0;
  for (const { 0: match, index } of text.matchAll(/https?:\/\/[^\s<>"“”]+/gi)) {
    // What is after a link in a sentence is not part of it.
    let link = match.replace(/[.,;:!?'’*]+$/, '');
    while (link.endsWith(')') && !link.includes('(')) {
      link = link.slice(0, -1).replace(/[.,;:!?'’*]+$/, '');
    }
    if (!URL.canParse(link)) continue;
    if (index > end) {
      parts.push({ text: text.slice(end, index), isLink: false });
    }
    parts.push({ text: link, isLink: true });
    end = index + link.length;
  }
  if (end < text.length) parts.push({ text: text.slice(end), isLink: false });
  return parts;
}
