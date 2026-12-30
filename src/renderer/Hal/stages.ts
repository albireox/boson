/*
 *  @Author: José Sánchez-Gallego (gallegoj@uw.edu)
 *  @Date: 2026-12-24
 *  @Filename: stages.ts
 *  @License: BSD 3-clause (http://www.opensource.org/licenses/BSD-3-Clause)
 */

import { MACROS, type MacroName } from './macros';

/** The selection when the user has not chosen any stage. Empty means all. */
export function createEmptySelection(autoMode: boolean) {
  return autoMode ? ['auto'] : [];
}

/** The selection after the user changes it, with what they clicked last at the end. */
export function getNextSelection(selected: string[], autoMode: boolean) {
  const last = selected.at(-1);
  if (last === undefined) return createEmptySelection(autoMode);
  if (last === 'auto') return ['auto'];
  if (last === 'all') return [];
  return selected.filter((value) => value !== 'auto' && value !== 'all');
}

/** The stages after clicking on a stage, which adds or removes it. */
export function toggleStage(selected: string[], stage: string) {
  return selected.includes(stage)
    ? selected.filter((name) => name !== stage)
    : [...selected, stage];
}

/** The stages of the macro among those that HAL is running. */
export function getRunningStages(
  macro: MacroName,
  status: ReadonlyMap<string, string>
) {
  return [...status.keys()].filter((stage) =>
    MACROS[macro].stages.includes(stage)
  );
}

/** Those of the expose macro that the command needs. Empty if both instruments expose. */
export function getExposeStages(stages: string[]) {
  return stages.length === 1 ? stages : [];
}

/**
 * The selection after HAL reports the stages of a running macro. It does not change if
 * they are not known, since an empty selection would run all of them, or if it already
 * includes all of them.
 */
export function syncSelection(
  macro: MacroName,
  selected: string[],
  status: ReadonlyMap<string, string>
) {
  const running = getRunningStages(macro, status);
  if (running.length === 0) return selected;
  if (running.length < MACROS[macro].stages.length) return running;
  return selected.includes('auto') ? selected : [];
}

export interface Step {
  name: string;
  label: string;
  /** Position in the stepper. Concurrent stages share it. */
  position: number;
  active: boolean;
  completed: boolean;
  failed: boolean;
  /** HAL has reported the stages that it runs, and this is not one of them. */
  skipped: boolean;
  /** Whether the user can choose to run it. */
  selectable: boolean;
}

function capitalise(text: string) {
  return text.charAt(0).toUpperCase() + text.slice(1).toLowerCase();
}

/**
 * The order in which HAL runs the stages, which depends on the design. Undefined if none of
 * them is running, since HAL also repeats the status of the last run when it is asked for it.
 */
export function getReportedOrder(status: ReadonlyMap<string, string>) {
  const isRunning = [...status.values()].some((value) =>
    ['active', 'failing', 'cancelling'].includes(value.trim())
  );
  return isRunning
    ? [...status.keys()].map((stage) => stage.trim())
    : undefined;
}

/** Sorts the stages that HAL has reported. The others stay where they are. */
function sortStages(stages: string[], order: readonly string[]) {
  const reported = order.filter((stage) => stages.includes(stage));
  let next = 0;
  return stages.map((stage) =>
    reported.includes(stage) ? reported[next++] : stage
  );
}

/**
 * The steps of a macro, with the status that HAL has reported, and in the order that it has
 * reported, if any.
 */
export function getSteps(
  macro: MacroName,
  status: ReadonlyMap<string, string>,
  order: readonly string[] = []
): Step[] {
  const {
    stages,
    preconditionStages,
    cleanupStages,
    concurrent,
    descriptions,
  } = MACROS[macro];
  const trimmed = new Map(
    [...status].map(([name, value]) => [name.trim(), value.trim()])
  );

  let index = -1;
  let lastGroup: string[] | undefined;
  const all = [
    ...preconditionStages,
    ...sortStages(stages, order),
    ...cleanupStages,
  ].map((name) => {
    const group = concurrent.find((names) => names.includes(name));
    if (!group || group !== lastGroup) index += 1;
    lastGroup = group;
    return { name, index };
  });

  // Only the first cancelled stage is marked.
  const cancelled = all.find(
    ({ name }) => trimmed.get(name) === 'cancelled'
  )?.name;

  return all.map(({ name, index }) => {
    const value = trimmed.get(name);
    return {
      name,
      label: descriptions[name] ?? capitalise(name),
      position: index,
      active: value === 'active',
      completed: value === 'finished',
      failed: value === 'failed' || name === cancelled,
      skipped: trimmed.size > 0 && !trimmed.has(name),
      selectable: stages.includes(name),
    };
  });
}

/** Whether any stage has failed or has been cancelled. */
export function getStagesResult(status: ReadonlyMap<string, string>) {
  const values = [...status.values()];
  return {
    failed: values.includes('failed') || values.includes('failing'),
    cancelled: values.includes('cancelling') || values.includes('cancelled'),
  };
}
