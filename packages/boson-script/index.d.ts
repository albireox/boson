/*
 *  @Author: José Sánchez-Gallego (gallegoj@uw.edu)
 *  @Date: 2026-12-24
 *  @Filename: index.d.ts
 *  @License: BSD 3-clause (http://www.opensource.org/licenses/BSD-3-Clause)
 */

// The interface between boson and the external scripts. There is no code here: boson
// provides it when it loads a script. Changes that are not compatible with the existing
// scripts need a new `API_VERSION` in `src-tauri/src/scripts/mod.rs`.

import type { ComponentType, ReactNode } from 'react';

/** A number that the user can change before running the script. */
export interface Parameter {
  label: string;
  default: number;
  min?: number;
  max?: number;
  /** Only accept whole numbers. */
  integer?: boolean;
  unit?: string;
}

/**
 * What a script can do while it runs. All the functions fail once the script has to stop,
 * so do not catch their errors unless you throw them again.
 */
export interface ScriptContext {
  /** Whether the commands are only shown in the log, without sending them. */
  readonly dryRun: boolean;
  /**
   * Sends a command, `<actor> <command>`, and waits until it is done. It fails if the
   * command does, which stops the script.
   */
  send: (command: string) => Promise<void>;
  /** Waits some time, in milliseconds. */
  sleep: (duration: number) => Promise<void>;
  /**
   * The last values of a keyword, `<actor>.<keyword>`, which must be in `keywords`. Empty
   * if it is not known.
   */
  keyword: (name: string) => readonly unknown[];
  /** Shows a message in the window. */
  log: (message: string) => void;
}

export interface Script<Name extends string = string> {
  /** The keywords that `run` reads, `<actor>.<keyword>`. */
  keywords?: readonly string[];
  parameters?: Record<Name, Parameter>;
  /** Shown between the parameters and the log. */
  View?: ComponentType;
  /** Called when the user clicks on _Run_. */
  run: (
    context: ScriptContext,
    parameters: Record<Name, number>
  ) => Promise<void>;
}

/** Only checks the types. A script must export the result by default. */
export function defineScript<Name extends string = never>(
  script: Script<Name>
): Script<Name>;

/** The last values of a keyword, `<actor>.<keyword>`. Only for components. */
export function useKeyword(name: string): readonly unknown[];

/** A part of the window, in a box with a title. */
export const Panel: ComponentType<{ title: string; children: ReactNode }>;

/** A label, and its value at the right. */
export const Field: ComponentType<{ label: string; children: ReactNode }>;

/** The value of something sent by an actor. */
export const Value: ComponentType<{
  children: ReactNode;
  severity?: 'normal' | 'warning' | 'error';
}>;
