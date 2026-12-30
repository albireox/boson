/*
 *  @Author: José Sánchez-Gallego (gallegoj@uw.edu)
 *  @Date: 2022-11-24
 *  @Filename: LogConfigContext.ts
 *  @License: BSD 3-clause (http://www.opensource.org/licenses/BSD-3-Clause)
 */

import React from 'react';

/** Which messages are shown, depending on whether they belong to a command. */
export type LogMode =
  | 'all'
  | 'commands'
  | 'commandsAndReplies'
  | 'myCommandsAndReplies';

const defaultLogConfig: LogConfig = {
  mode: 'all',
  codes: new Set(['i', 'w', 'e']),
  actors: new Set(),
  searchText: null,
  searchShowMatched: false,
  searchUseRegEx: false,
  wrap: false,
  highlightCommands: 'mine',
};

export interface LogConfig {
  mode: LogMode;
  codes: Set<string>;
  actors: Set<string>;
  searchText: string | null;
  searchShowMatched: boolean;
  searchUseRegEx: boolean;
  wrap: boolean;
  highlightCommands: string;
}

export interface LogConfigContextValue {
  config: LogConfig;
  setConfig: React.Dispatch<React.SetStateAction<LogConfig>>;
  setSearchText: (text: string) => void;
  setShowMatched: (mode: boolean) => void;
  setUseRegEx: (mode: boolean) => void;
  setMode: (mode: LogMode) => void;
  toggleCode: (code: string) => void;
  toggleActor: (actor: string) => void;
  toggleWrap: () => void;
  clearActors: () => void;
  reset: () => void;
}

const defaultContextValue: LogConfigContextValue = {
  config: defaultLogConfig,
  setConfig: () => {},
  setMode: () => {},
  toggleCode: () => {},
  setSearchText: () => {},
  setShowMatched: () => {},
  setUseRegEx: () => {},
  toggleActor: () => {},
  toggleWrap: () => {},
  clearActors: () => {},
  reset: () => {},
};

const LogConfigContext =
  React.createContext<LogConfigContextValue>(defaultContextValue);

export function createLogConfig(
  config: LogConfig,
  setConfig: React.Dispatch<React.SetStateAction<LogConfig>>
): LogConfigContextValue {
  return {
    config,
    setConfig,
    setMode: (mode) => {
      setConfig((current) => ({
        ...current,
        mode,
      }));
    },
    toggleCode: (code) => {
      const codeL = code.toLowerCase()[0];
      setConfig((current) => {
        const codes = new Set(current.codes);
        if (!codes.delete(codeL)) codes.add(codeL);
        return {
          ...current,
          codes,
        };
      });
    },
    setSearchText: (text) => {
      setConfig((current) => {
        if (current.searchText === text || (!current.searchText && !text))
          return current;

        return {
          ...current,
          searchText: text || null,
        };
      });
    },
    setShowMatched: (mode) => {
      setConfig((current) => ({
        ...current,
        searchShowMatched: mode,
      }));
    },
    setUseRegEx: (mode) => {
      setConfig((current) => ({
        ...current,
        searchUseRegEx: mode,
      }));
    },
    toggleActor: (actor) => {
      setConfig((current) => {
        const actors = new Set(current.actors);
        if (!actors.delete(actor)) actors.add(actor);
        return {
          ...current,
          actors,
        };
      });
    },
    toggleWrap: () => {
      setConfig((current) => ({
        ...current,
        wrap: !current.wrap,
      }));
    },
    clearActors: () => {
      setConfig((current) => ({
        ...current,
        actors: new Set(),
      }));
    },
    reset: () => {
      setConfig(defaultLogConfig);
    },
  };
}

export default LogConfigContext;
export { defaultLogConfig };
