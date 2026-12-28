/*
 *  @Author: José Sánchez-Gallego (gallegoj@uw.edu)
 *  @Date: 2026-12-28
 *  @Filename: commandFile.ts
 *  @License: BSD 3-clause (http://www.opensource.org/licenses/BSD-3-Clause)
 */

/** In bytes. Much more than any list of commands, which are saved with the settings. */
const MAX_SIZE = 256 * 1024;

/**
 * The text of a file with a command on each line, as those of _Run Commands_ in STUI. The
 * lines always end in `\n`. Fails, with a message for the user, if it is not a text file.
 */
export async function readCommandFile(file: File) {
  if (file.size > MAX_SIZE) {
    throw new Error(`${file.name} is too large to be a list of commands`);
  }

  const bytes = await file.arrayBuffer().catch(() => {
    throw new Error(`${file.name} could not be read`);
  });
  let text: string;
  try {
    text = new TextDecoder('utf-8', { fatal: true }).decode(bytes);
  } catch {
    throw new Error(`${file.name} is not a text file in UTF-8`);
  }
  if (text.includes('\0')) throw new Error(`${file.name} is not a text file`);
  if (text.trim() === '') throw new Error(`${file.name} is empty`);

  return text.replace(/\r\n?/g, '\n');
}
