/*
 *  @Author: José Sánchez-Gallego (gallegoj@uw.edu)
 *  @Date: 2026-12-28
 *  @Filename: settings.ts
 *  @License: BSD 3-clause (http://www.opensource.org/licenses/BSD-3-Clause)
 */

// The settings of the scripts, external or not. Each one defines its own, and the
// preferences show them. Unlike the rest of the configuration, the default values are in the
// definitions, and not in `defaults.json`, since boson does not know the external scripts.

import type { Setting, SettingValue } from 'boson-script';

/** By their names, in the order in which they are shown. */
export type Settings = Readonly<Record<string, Setting>>;

/** The type of the values of a setting. */
type ValueOf<S extends Setting> = S extends { type: 'boolean' }
  ? boolean
  : S extends { type: 'number' }
    ? number
    : S extends { type: 'choice'; options: readonly { value: infer Value }[] }
      ? Value
      : string;

export type SettingValues<Definitions extends Settings> = {
  readonly [Name in keyof Definitions]: ValueOf<Definitions[Name]>;
};

/** The key of the configuration with the values of a script, from the label of its window. */
export function getSettingsKey(label: string) {
  return `scripts.${label}`;
}

export function isValidSetting(
  value: unknown,
  setting: Setting
): value is SettingValue {
  switch (setting.type) {
    case 'boolean':
      return typeof value === 'boolean';
    case 'number': {
      const { min = -Infinity, max = Infinity, integer = false } = setting;
      return (
        typeof value === 'number' &&
        Number.isFinite(value) &&
        value >= min &&
        value <= max &&
        (!integer || Number.isInteger(value))
      );
    }
    case 'choice':
      return setting.options.some((option) => option.value === value);
    default:
      return typeof value === 'string';
  }
}

/**
 * The values of all the settings. Those that the user has not changed, or that are not valid
 * any more, since the script may have changed, have the default one.
 */
export function readSettings<Definitions extends Settings>(
  definitions: Definitions,
  saved: unknown
) {
  const values = new Map(
    typeof saved === 'object' && saved !== null ? Object.entries(saved) : []
  );
  return Object.fromEntries(
    Object.entries(definitions).map(([name, setting]) => {
      const value = values.get(name);
      return [name, isValidSetting(value, setting) ? value : setting.default];
    })
  ) as SettingValues<Definitions>;
}

/** The value of a setting for a script, which fails if it does not have it. */
export function getSetting<Type extends SettingValue>(
  values: Readonly<Record<string, SettingValue>>,
  name: string
) {
  if (!Object.hasOwn(values, name)) {
    throw new Error(`${name} is not in the settings of the script`);
  }
  return values[name] as Type;
}
