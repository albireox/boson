/*
 *  @Author: José Sánchez-Gallego (gallegoj@uw.edu)
 *  @Date: 2026-12-24
 *  @Filename: filter.test.ts
 *  @License: BSD 3-clause (http://www.opensource.org/licenses/BSD-3-Clause)
 */

import type { Reply } from 'renderer/api';
import { describe, expect, it } from 'vite-plus/test';
import { type LogConfig, defaultLogConfig } from './LogConfigContext';
import { createFilter } from './filter';

function makeReply(id: number, reply: Partial<Reply> = {}): Reply {
  return {
    id,
    date: 0,
    sender: 'hal',
    commander: null,
    commandId: null,
    code: 'i',
    internal: false,
    mine: false,
    keywords: { n: [id] },
    text: `.hal hal i n=${id}`,
    ...reply,
  };
}

describe('createFilter', () => {
  const accepts = (
    reply: Partial<Reply>,
    config: Partial<LogConfig> = {},
    showInternal = false
  ) =>
    createFilter(
      { ...defaultLogConfig, ...config },
      showInternal
    )(makeReply(1, reply));

  it('hides debug messages by default', () => {
    expect(accepts({ code: 'd' })).toBe(false);
    expect(accepts({ code: 'd' }, { codes: new Set(['d']) })).toBe(true);
  });

  it('shows the state of the commands as info, and failures as errors', () => {
    const info = { codes: new Set(['i']) };
    const error = { codes: new Set(['e']) };
    for (const code of ['s', '>', ':'] as const) {
      expect(accepts({ code }, info)).toBe(true);
      expect(accepts({ code }, error)).toBe(false);
    }
    for (const code of ['f', '!'] as const) {
      expect(accepts({ code }, info)).toBe(false);
      expect(accepts({ code }, error)).toBe(true);
    }
  });

  it('filters by actor and internal', () => {
    expect(accepts({}, { actors: new Set(['jaeger']) })).toBe(false);
    expect(accepts({}, { actors: new Set(['hal']) })).toBe(true);
    expect(accepts({ internal: true })).toBe(false);
    expect(accepts({ internal: true }, {}, true)).toBe(true);
  });

  it('searches only if showing matches', () => {
    const search = { searchText: 'n=[0-9]', searchShowMatched: true };
    expect(accepts({}, { ...search, searchShowMatched: false })).toBe(true);
    expect(accepts({}, search)).toBe(false);
    expect(accepts({}, { ...search, searchUseRegEx: true })).toBe(true);
  });

  it('accepts incomplete regular expressions', () => {
    const search = {
      searchText: 'f(',
      searchShowMatched: true,
      searchUseRegEx: true,
    };
    expect(accepts({ text: 'f(x)' }, search)).toBe(true);
    expect(accepts({ text: 'fx' }, search)).toBe(false);
  });
});
