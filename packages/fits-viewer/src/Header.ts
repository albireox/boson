/*
 *  @Author: José Sánchez-Gallego (gallegoj@uw.edu)
 *  @Date: 2026-12-24
 *  @Filename: Header.ts
 *  @License: BSD 3-clause (http://www.opensource.org/licenses/BSD-3-Clause)
 */

export type HeaderValue = string | number | boolean | null;

export interface Card {
  keyword: string;
  /** `null` if the card does not have a value, or it is not defined. */
  value: HeaderValue;
  comment: string;
}

export const CARD_SIZE = 80;

function parseValue(text: string): HeaderValue {
  const value = text.trim();
  if (value === 'T') return true;
  if (value === 'F') return false;
  if (value === '') return null;
  // Fortran allows a D in the exponent.
  const number = Number(value.replace(/[dD]/, 'e'));
  // Complex numbers, for example, are not converted.
  return Number.isNaN(number) ? value : number;
}

/** Converts the 80 characters of a card. */
export function parseCard(text: string): Card {
  let keyword = text.slice(0, 8).trim();
  let rest = text.slice(8);

  if (keyword === 'HIERARCH' && rest.includes('=')) {
    // Convention for long keywords: HIERARCH ESO DET NAME = 'value'
    const index = rest.indexOf('=');
    keyword = rest.slice(0, index).trim();
    rest = rest.slice(index + 1);
  } else if (rest.startsWith('= ')) {
    rest = rest.slice(2);
  } else if (keyword !== 'CONTINUE') {
    // COMMENT, HISTORY, etc.
    return { keyword, value: null, comment: rest.trimEnd() };
  }

  // The quotes inside a string are duplicated. The final spaces are not significant.
  const string = /^\s*'((?:[^']|'')*)'\s*(?:\/(.*))?$/.exec(rest);
  if (string) {
    return {
      keyword,
      value: string[1].replaceAll("''", "'").trimEnd(),
      comment: (string[2] ?? '').trim(),
    };
  }

  const [value, ...comment] = rest.split('/');
  return {
    keyword,
    value: parseValue(value),
    comment: comment.join('/').trim(),
  };
}

/** The header of a FITS extension. */
export default class Header {
  readonly cards: Card[] = [];

  constructor(cards: Iterable<Card>) {
    for (const card of cards) {
      const last = this.cards.at(-1);
      if (
        card.keyword === 'CONTINUE' &&
        typeof last?.value === 'string' &&
        last.value.endsWith('&')
      ) {
        // Long strings are divided in several cards.
        this.cards[this.cards.length - 1] = {
          keyword: last.keyword,
          value: last.value.slice(0, -1) + String(card.value ?? ''),
          comment: `${last.comment} ${card.comment}`.trim(),
        };
      } else {
        this.cards.push(card);
      }
    }
  }

  /** The value of a keyword, or `undefined` if it is not in the header. */
  get(keyword: string) {
    const name = keyword.toUpperCase();
    return this.cards.find((card) => card.keyword.toUpperCase() === name)
      ?.value;
  }

  /** The value of a keyword that must be a number. */
  getNumber(keyword: string, defaultValue?: number) {
    const value = this.get(keyword) ?? defaultValue;
    if (typeof value !== 'number') {
      throw new Error(`The header does not have a valid ${keyword}`);
    }
    return value;
  }
}
