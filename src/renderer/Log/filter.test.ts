/*
 *  @Author: José Sánchez-Gallego (gallegoj@uw.edu)
 *  @Date: 2026-12-24
 *  @Filename: filter.test.ts
 *  @License: BSD 3-clause (http://www.opensource.org/licenses/BSD-3-Clause)
 */

import type { Reply } from 'renderer/api';
import { describe, expect, it } from 'vite-plus/test';
import {
  type LogConfig,
  type LogMode,
  defaultLogConfig,
} from './LogConfigContext';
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

  describe('commands announced by the hub', () => {
    const queued = (id: number, actor: string, reply: Partial<Reply> = {}) =>
      makeReply(1, {
        sender: 'cmds',
        commander: 'cherno.cherno',
        code: '>',
        keywords: {
          CmdQueued: [id, 1.5, 'cherno.cherno', 7, actor, 9, 'set focus=1'],
        },
        text: `cherno.cherno CmdStarted ${actor} set focus=1`,
        ...reply,
      });
    const done = (id: number, code: ':' | 'f' = ':') =>
      makeReply(2, {
        sender: 'cmds',
        commander: 'cherno.cherno',
        code,
        keywords: { CmdDone: [id, code] },
        text: 'cherno.cherno CmdDone',
      });
    const filter = (config: Partial<LogConfig>, replies: Reply[]) =>
      replies.map(createFilter({ ...defaultLogConfig, ...config }, false));

    it('are shown with the replies of the actor', () => {
      const replies = [
        queued(1, 'tcc'),
        queued(2, 'hal'),
        done(2),
        done(1),
        // It started before the first reply.
        done(3),
      ];
      const actors = (...names: string[]) => ({ actors: new Set(names) });
      expect(filter(actors('tcc'), replies)).toEqual([
        true,
        false,
        false,
        true,
        false,
      ]);
      expect(filter(actors('cherno'), replies)).not.toContain(true);
      expect(filter(actors('cmds'), replies)).not.toContain(false);
      expect(filter({}, replies)).not.toContain(false);
    });

    it('are matched even if the start is hidden', () => {
      const config = {
        actors: new Set(['tcc']),
        codes: new Set<'e'>(['e']),
      };
      expect(filter(config, [queued(1, 'tcc'), done(1, 'f')])).toEqual([
        false,
        true,
      ]);
    });

    it('are hidden if they are internal', () => {
      const actors = new Set(['tcc']);
      expect(
        filter({ actors }, [queued(1, 'tcc', { internal: true })])
      ).toEqual([false]);
    });
  });

  describe('modes', () => {
    const other = { commander: 'APO.Other', commandId: 'APO.Other/3' };
    const mine = { commander: 'APO.Me', commandId: 'APO.Me/1', mine: true };
    const queued = (id: number, commander: string, actor: string) => ({
      sender: 'cmds',
      commander,
      code: '>' as const,
      keywords: { CmdQueued: [id, 1.5, commander, 3, actor, 9, 'status'] },
    });
    const done = (id: number, commander: string) => ({
      sender: 'cmds',
      commander,
      code: ':' as const,
      keywords: { CmdDone: [id, ':'] },
    });

    /** The names of the replies that are shown. */
    const getShown = (
      mode: LogMode,
      replies: Record<string, Partial<Reply>>,
      config: Partial<LogConfig> = {}
    ) => {
      const filter = createFilter(
        { ...defaultLogConfig, ...config, mode },
        false
      );
      return Object.keys(replies).filter((name) =>
        filter(makeReply(1, replies[name]))
      );
    };

    const replies: Record<string, Partial<Reply>> = {
      broadcast: { code: 'w' },
      // boson does not know the commander of these.
      sent: { commandId: 'APO.Me/1', mine: true, code: 's' },
      myReply: mine,
      myDebug: { ...mine, code: 'd' },
      myEnd: { ...mine, code: ':' },
      notSent: { commandId: 'APO.Me/2', mine: true, code: 'f' },
      queued: queued(1, 'APO.Other', 'hal'),
      otherReply: other,
      otherEnd: { ...other, code: ':' },
      done: done(1, 'APO.Other'),
    };

    it('shows everything by default', () => {
      expect(getShown('all', replies)).toEqual(
        Object.keys(replies).filter((name) => name !== 'myDebug')
      );
    });

    it('shows only when the commands start and end', () => {
      expect(getShown('commands', replies)).toEqual([
        'sent',
        'myEnd',
        'notSent',
        'queued',
        // Without `otherEnd`, which is the same.
        'done',
      ]);
    });

    it('shows the end of commands that are not announced', () => {
      const { otherReply, otherEnd } = replies;
      expect(getShown('commands', { otherReply, otherEnd })).toEqual([
        'otherEnd',
      ]);
    });

    it('shows the replies to the commands', () => {
      expect(getShown('commandsAndReplies', replies)).toEqual(
        Object.keys(replies).filter(
          (name) => !['broadcast', 'myDebug'].includes(name)
        )
      );
      expect(getShown('myCommandsAndReplies', replies)).toEqual([
        'sent',
        'myReply',
        'myEnd',
        'notSent',
      ]);
    });

    it('ignores the commands that are not from users', () => {
      const automatic = {
        weather: queued(1, 'apo.apo', 'tcc'),
        weatherReply: { sender: 'tcc', commander: 'apo.apo' },
        weatherDone: done(1, 'apo.apo'),
        hub: queued(2, '.hub', 'tcc'),
        keys: queued(3, 'APO.Other', 'keys'),
        keysReply: { ...other, sender: 'keys_tcc' },
        keysDone: done(3, 'APO.Other'),
      };
      expect(getShown('commands', automatic)).toEqual([]);
      expect(getShown('commandsAndReplies', automatic)).toEqual([]);
    });

    it('can be used with the other filters', () => {
      const mixed = {
        ...replies,
        tcc: { ...other, sender: 'tcc' },
        error: { ...other, code: 'e' as const },
      };
      expect(
        getShown('commandsAndReplies', mixed, { actors: new Set(['tcc']) })
      ).toEqual(['tcc']);
      expect(
        getShown('commandsAndReplies', mixed, { codes: new Set(['e']) })
      ).toEqual(['notSent', 'error']);
    });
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
