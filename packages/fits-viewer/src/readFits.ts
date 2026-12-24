/*
 *  @Author: José Sánchez-Gallego (gallegoj@uw.edu)
 *  @Date: 2026-12-24
 *  @Filename: readFits.ts
 *  @License: BSD 3-clause (http://www.opensource.org/licenses/BSD-3-Clause)
 */

import { gunzipSync } from 'fflate';
import Header, { type Card, CARD_SIZE, parseCard } from './Header';

const BLOCK_SIZE = 2880;

/** An extension of a FITS file. The first one is the primary. */
export interface Extension {
  /** The header as it is in the file. See `readImage` for that of a compressed image. */
  header: Header;
  /** The data, without converting. */
  data: Uint8Array;
}

function getDataSize(header: Header) {
  const naxis = header.getNumber('NAXIS');
  if (naxis === 0) return 0;

  let elements = 1;
  for (let axis = 1; axis <= naxis; axis += 1) {
    elements *= header.getNumber(`NAXIS${axis}`);
  }
  return (
    (Math.abs(header.getNumber('BITPIX')) / 8) *
    header.getNumber('GCOUNT', 1) *
    (header.getNumber('PCOUNT', 0) + elements)
  );
}

/** Reads the header that starts at `start`, and returns it with where it ends. */
function readHeader(bytes: Uint8Array, start: number) {
  const decoder = new TextDecoder('latin1');
  const cards: Card[] = [];
  for (
    let offset = start;
    offset + CARD_SIZE <= bytes.length;
    offset += CARD_SIZE
  ) {
    const text = decoder.decode(bytes.subarray(offset, offset + CARD_SIZE));
    if (text.trimEnd() === 'END') {
      const size = offset + CARD_SIZE - start;
      const end = start + Math.ceil(size / BLOCK_SIZE) * BLOCK_SIZE;
      return { header: new Header(cards), end };
    }
    if (text.trim()) cards.push(parseCard(text));
  }
  throw new Error('The FITS file is not complete');
}

/** Reads the extensions of a FITS file, which can be compressed with gzip. */
export default function readFits(file: ArrayBuffer | Uint8Array): Extension[] {
  let bytes = file instanceof Uint8Array ? file : new Uint8Array(file);
  if (bytes[0] === 0x1f && bytes[1] === 0x8b) bytes = gunzipSync(bytes);

  const start = new TextDecoder('latin1').decode(bytes.subarray(0, 9));
  if (start !== 'SIMPLE  =') throw new Error('This is not a FITS file');

  const extensions: Extension[] = [];
  let offset = 0;
  // There may be something after the last extension, which is not part of the file.
  while (offset < bytes.length) {
    if (offset > 0) {
      const name = new TextDecoder('latin1').decode(
        bytes.subarray(offset, offset + 8)
      );
      if (name !== 'XTENSION') break;
    }
    const { header, end } = readHeader(bytes, offset);
    const size = getDataSize(header);
    if (end + size > bytes.length) {
      throw new Error('The FITS file is not complete');
    }
    extensions.push({ header, data: bytes.subarray(end, end + size) });
    offset = end + Math.ceil(size / BLOCK_SIZE) * BLOCK_SIZE;
  }
  return extensions;
}
