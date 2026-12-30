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
export interface NumberParameter {
  type?: 'number';
  label: string;
  default: number;
  min?: number;
  max?: number;
  /** Only accept whole numbers. */
  integer?: boolean;
  unit?: string;
}

/** Text, in one or more lines, that the user can change before running the script. */
export interface TextParameter {
  type: 'text';
  label: string;
  default: string;
  placeholder?: string;
}

/** Something that the user can turn on or off before running the script. */
export interface BooleanParameter {
  type: 'boolean';
  label: string;
  default: boolean;
}

export type Parameter = NumberParameter | TextParameter | BooleanParameter;

/** What `run` receives for one parameter. */
export type ParameterValue<Type extends Parameter> = Type extends TextParameter
  ? string
  : Type extends BooleanParameter
    ? boolean
    : number;

/** What `run` receives for all the parameters. */
export type ParameterValues<Parameters extends Record<string, Parameter>> = {
  [Name in keyof Parameters]: ParameterValue<Parameters[Name]>;
};

interface SettingBase {
  label: string;
  /** Shown below the label. */
  description?: string;
}

export interface BooleanSetting extends SettingBase {
  type: 'boolean';
  default: boolean;
}

export interface NumberSetting extends SettingBase {
  type: 'number';
  default: number;
  min?: number;
  max?: number;
  /** Only accept whole numbers. */
  integer?: boolean;
  unit?: string;
}

/** Text in one line. */
export interface TextSetting extends SettingBase {
  type: 'text';
  default: string;
  placeholder?: string;
}

/** One of several options. */
export interface ChoiceSetting extends SettingBase {
  type: 'choice';
  /** The `value` of one of the options. */
  default: string;
  options: readonly { value: string; label: string }[];
}

/**
 * Something that the user can change in the preferences of boson, and is kept. The external
 * scripts define them in `settings`, in `manifest.json`, by their names.
 */
export type Setting =
  | BooleanSetting
  | NumberSetting
  | TextSetting
  | ChoiceSetting;

export type SettingValue = boolean | number | string;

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
  /**
   * The value of a setting, which must be in the manifest. It is the one when the script
   * started, even if the user changes it later. The type is that of its default value, and
   * is not checked: `setting<boolean>('confirm')`.
   */
  setting: <Type extends SettingValue = SettingValue>(name: string) => Type;
  /**
   * Highlights a line, counting from 1, in the box of a parameter with `type: 'text'`, and
   * scrolls to it. For example, the command that is running. It replaces the previous one of
   * that parameter, or removes it if it is `null`. It is also removed when the script ends.
   */
  highlightLine: (parameter: string, line: number | null) => void;
  /** Shows a message in the window. */
  log: (message: string) => void;
}

export interface ViewProps {
  /** What the user has chosen, by name. Those that are not valid are missing. */
  parameters?: Readonly<Record<string, number | string | boolean>>;
}

export interface Script<
  Parameters extends Record<string, Parameter> = Record<string, Parameter>,
> {
  /** The keywords that `run` reads, `<actor>.<keyword>`. */
  keywords?: readonly string[];
  parameters?: Parameters;
  /** Shown between the parameters and the log. */
  View?: ComponentType<ViewProps>;
  /** Called when the user clicks on _Run_. */
  run: (
    context: ScriptContext,
    parameters: ParameterValues<Parameters>
  ) => Promise<void>;
}

/** Only checks the types. A script must export the result by default. */
export function defineScript<
  Parameters extends Record<string, Parameter> = Record<never, Parameter>,
>(script: Script<Parameters>): Script<Parameters>;

/** The last values of a keyword, `<actor>.<keyword>`. Only for components. */
export function useKeyword(name: string): readonly unknown[];

/**
 * The current value of a setting, which must be in the manifest. Only for components. The
 * type is that of its default value, and is not checked.
 */
export function useSetting<Type extends SettingValue = SettingValue>(
  name: string
): Type;

/** A part of the window, in a box with a title. */
export const Panel: ComponentType<{ title: string; children: ReactNode }>;

/** A label, and its value at the right. */
export const Field: ComponentType<{ label: string; children: ReactNode }>;

/** The value of something sent by an actor. */
export const Value: ComponentType<{
  children: ReactNode;
  severity?: 'normal' | 'warning' | 'error';
}>;
