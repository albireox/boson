/*
 *  @Author: José Sánchez-Gallego (gallegoj@uw.edu)
 *  @Date: 2022-11-06
 *  @Filename: keywords.ts
 *  @License: BSD 3-clause (http://www.opensource.org/licenses/BSD-3-Clause)
 */

import { Keyword } from './types';

function evaluateKeyword(value: string) {
  if (value === '') return undefined;

  switch (value) {
    case 'F':
    case 'f':
      return false;
    case 'T':
    case 't':
      return true;
    default:
      break;
  }
  if (!Number.isNaN(Number(value))) {
    return Number(value);
  }
  const match = value.match(/^["]+(.*)["]+$|^(?!")(.+)(?<!")$/);
  if (match) {
    return match[1] || match[2];
  }
  return value;
}

const lineRegex = new RegExp(
  '(?<commander>(?:\\.?\\w+)+)\\s+' +
    '(?<commandId>\\d+)\\s+' +
    '(?<sender>\\w+)\\s+' +
    '(?<code>[diwfe:DIWFE>])\\s*' +
    '(?<keywords>.+)?'
);

export default function parseLine(
  line: string
): [RegExpMatchArray | null, Keyword[]] {
  const lineTrimmed = line.trim();
  if (!lineTrimmed) return [null, []];

  const lineMatched = lineTrimmed.match(lineRegex);
  if (!lineMatched || !lineMatched.groups) return [null, []];

  if (lineMatched.groups.keywords) {
    const payload = lineMatched.groups.keywords;
    // Chat text can contain the delimiters used by ordinary actor keywords.
    const chat =
      lineMatched.groups.sender === 'msg'
        ? payload.match(/^msg\s*=\s*([^,;]+),\s*"((?:[^"\\]|\\.)*)"\s*(?:;\s*|$)/)
        : null;
    const matchedKeywords = chat ? payload.slice(chat[0].length) : payload;

    const keywords = (matchedKeywords
      ? matchedKeywords.split(/;(?=(?:[^"]*"[^"]*")*[^"]*$)/)
      : [])
      .map((kw: string) => {
        let key: string;
        let values: string;

        const kwMatched = kw.trim().match(/^(?<key>\w+)\s*=(?<values>.*)$/);
        if (!kwMatched || !kwMatched.groups) {
          // Case where the keyword does not have a value (e.g. loggedIn).
          key = kw.trim();
          values = '';
        } else {
          key = kwMatched.groups.key;
          values = kwMatched.groups.values;
        }

        // A missing field still occupies a position in an actor's reply.
        // A bare keyword has no fields, whereas "key=" has one empty field.
        const rawValues = kwMatched
          ? values.split(/,(?=(?:[^"]*"[^"]*")*[^"]*$)/)
          : [];

        const keyword: Keyword = {
          name: key,
          sender: lineMatched.groups?.sender,
          commander: lineMatched.groups?.commander,
          values: rawValues.map((value) => evaluateKeyword(value.trim())),
        
          isCurrent: true,
          isGenuine: true,
          timestamp: Date.now(),
          replyCode: lineMatched.groups?.code,
        };
        return keyword;
      });

    if (chat) {
      keywords.unshift({
        name: 'msg',
        sender: lineMatched.groups.sender,
        commander: lineMatched.groups.commander,
        values: [chat[1].trim(), chat[2].replace(/\\(["\\])/g, '$1')],
        isCurrent: true,
        isGenuine: true,
        timestamp: Date.now(),
        replyCode: lineMatched.groups.code,
      });
    }

    return [lineMatched, keywords];
  }

  return [lineMatched, []];
}
