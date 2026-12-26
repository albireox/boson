/*
 *  @Author: José Sánchez-Gallego (gallegoj@uw.edu)
 *  @Date: 2026-12-25
 *  @Filename: version.ts
 *  @License: BSD 3-clause (http://www.opensource.org/licenses/BSD-3-Clause)
 */

/** Major, minor, and patch. Those that are missing are zero. */
function parseVersion(text: string) {
  const match = /^(\d+)(?:\.(\d+)(?:\.(\d+))?)?/.exec(text.trim());
  return match?.slice(1).map((part) => Number(part ?? 0));
}

/**
 * Whether the version of an actor is the minimum one or later. It is not if the version is
 * not known. The suffix of the pre-releases is ignored, so `2.1.0a1` is the same as
 * `2.1.0`. The back-end does the same in `windows.rs`.
 */
export function isVersionAtLeast(version: string | undefined, minimum: string) {
  const current = parseVersion(version ?? '');
  const required = parseVersion(minimum);
  if (!current || !required) return false;

  const index = current.findIndex((part, i) => part !== required[i]);
  return index === -1 || current[index] > required[index];
}
