/*
 *  @Author: José Sánchez-Gallego (gallegoj@uw.edu)
 *  @Date: 2026-12-24
 *  @Filename: useLastValid.ts
 *  @License: BSD 3-clause (http://www.opensource.org/licenses/BSD-3-Clause)
 */

import React from 'react';

/**
 * The last value that was valid, to keep showing it while the keyword does not have
 * one. It is forgotten if the keyword stops being known.
 */
export default function useLastValid<T>(value: T | null, known: boolean) {
  const [last, setLast] = React.useState(value);
  const next = known ? (value ?? last) : null;
  if (next !== last) setLast(next);
  return next;
}
