/*
 *  @Author: José Sánchez-Gallego (gallegoj@uw.edu)
 *  @Date: 2026-12-28
 *  @Filename: commandFile.test.ts
 *  @License: BSD 3-clause (http://www.opensource.org/licenses/BSD-3-Clause)
 */

import { describe, expect, it } from 'vite-plus/test';
import { readCommandFile } from './commandFile';
import parseLoop from './parseLoop';

const read = (...parts: BlobPart[]) =>
  readCommandFile(new File(parts, 'a.txt'));

describe('readCommandFile', () => {
  it('reads the files of STUI', async () => {
    const text = '# Test\n\ntcc show time\ntui wait 5\n';
    expect(await read(text)).toBe(text);
    expect(parseLoop(await read(text))).toEqual({
      steps: [
        { kind: 'command', line: 2, command: 'tcc show time' },
        { kind: 'wait', line: 3, seconds: 5 },
      ],
      errors: [],
    });
  });

  it('accepts the ends of line of any system', async () => {
    expect(await read('a b\r\nc d\re f\n')).toBe('a b\nc d\ne f\n');
    // With the mark that some editors in Windows add.
    expect(await read('\uFEFFhal status')).toBe('hal status');
  });

  it('fails if it is not a list of commands', async () => {
    await expect(read(new Uint8Array([0xff, 0xfe, 1]))).rejects.toThrow(
      'a.txt is not a text file in UTF-8'
    );
    await expect(read('hal\0status')).rejects.toThrow('not a text file');
    await expect(read(' \n')).rejects.toThrow('a.txt is empty');
    await expect(read('a'.repeat(300_000))).rejects.toThrow('too large');
  });

  it('fails if it cannot be read', async () => {
    const file = new File(['hal status'], 'a.txt');
    file.arrayBuffer = () => Promise.reject(new Error('NotFoundError'));
    await expect(readCommandFile(file)).rejects.toThrow(
      'a.txt could not be read'
    );
  });
});
