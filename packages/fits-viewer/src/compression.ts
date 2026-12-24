/*
 *  @Author: José Sánchez-Gallego (gallegoj@uw.edu)
 *  @Date: 2026-12-24
 *  @Filename: compression.ts
 *  @License: BSD 3-clause (http://www.opensource.org/licenses/BSD-3-Clause)
 */

import { gunzipSync } from 'fflate';
import Header, { type Card } from './Header';
import type { Extension } from './readFits';

// The compressed images are tables in which each row has a tile of the image. See section
// 10 of the FITS standard, version 4.0.

const COLUMN_SIZES: Record<string, number> = {
  A: 1,
  B: 1,
  L: 1,
  I: 2,
  J: 4,
  E: 4,
  K: 8,
  D: 8,
  C: 8,
  P: 8,
  M: 16,
  Q: 16,
};

interface Column {
  offset: number;
  type: string;
}

function getColumns(header: Header) {
  const columns = new Map<string, Column>();
  let offset = 0;
  for (let i = 1; i <= header.getNumber('TFIELDS'); i += 1) {
    const format = /^(\d*)([A-Z])/.exec(String(header.get(`TFORM${i}`)));
    if (!format) throw new Error('The compressed image is not valid');
    const [, repeat, type] = format;
    columns.set(String(header.get(`TTYPE${i}`)), { offset, type });
    offset += Number(repeat || 1) * (COLUMN_SIZES[type] ?? 0);
  }
  return columns;
}

export function isCompressed({ header }: Extension) {
  return header.get('ZIMAGE') === true;
}

/** The header that the image had before being compressed. */
export function getImageHeader(header: Header) {
  const cards: Card[] = [];
  for (const card of header.cards) {
    const { keyword } = card;
    // These describe the table.
    if (
      /^(XTENSION|BITPIX|NAXIS\d*|[PG]COUNT|TFIELDS|THEAP|T(TYPE|FORM)\d+)$/.test(
        keyword
      )
    ) {
      continue;
    }
    // And these are the original ones.
    if (/^Z(BITPIX|NAXIS\d*|PCOUNT|GCOUNT)$/.test(keyword)) {
      cards.push({ ...card, keyword: keyword.slice(1) });
    } else if (keyword === 'ZTENSION') {
      cards.push({ ...card, keyword: 'XTENSION' });
    } else if (
      !/^Z(IMAGE|SIMPLE|EXTEND|BLOCKED|CMPTYPE|TILE\d+|NAME\d+|VAL\d+|HECKSUM|DATASUM|QUANTIZ|DITHER0)$/.test(
        keyword
      )
    ) {
      cards.push(card);
    }
  }
  return new Header(cards);
}

/** Uncompresses the first plane of the image, and returns it as it would be in a file. */
export function uncompress({ header, data }: Extension) {
  const algorithm = header.get('ZCMPTYPE');
  if (algorithm !== 'GZIP_1' && algorithm !== 'GZIP_2') {
    throw new Error(`Images compressed with ${algorithm} are not supported`);
  }

  const columns = getColumns(header);
  const column = columns.get('COMPRESSED_DATA');
  if (!column || (column.type !== 'P' && column.type !== 'Q')) {
    throw new Error('The compressed image is not valid');
  }
  if (columns.has('ZSCALE')) {
    throw new Error('Images with quantised values are not supported');
  }

  const size = Math.abs(header.getNumber('ZBITPIX')) / 8;
  const width = header.getNumber('ZNAXIS1');
  const height = header.getNumber('ZNAXIS2');
  const tileWidth = header.getNumber('ZTILE1', width);
  const tileHeight = header.getNumber('ZTILE2', 1);
  const rowSize = header.getNumber('NAXIS1');
  const heap = header.getNumber('THEAP', rowSize * header.getNumber('NAXIS2'));

  const view = new DataView(data.buffer, data.byteOffset, data.byteLength);
  const output = new Uint8Array(width * height * size);
  const buffer = new Uint8Array(tileWidth * tileHeight * size);

  let row = 0;
  for (let y = 0; y < height; y += tileHeight) {
    for (let x = 0; x < width; x += tileWidth) {
      const start = row * rowSize + column.offset;
      const [length, offset] =
        column.type === 'P'
          ? [view.getUint32(start), view.getUint32(start + 4)]
          : [
              Number(view.getBigUint64(start)),
              Number(view.getBigUint64(start + 8)),
            ];
      if (length === 0) {
        throw new Error(
          'The compressed image has tiles that are not supported'
        );
      }

      // The last tiles can be smaller.
      const columnsInTile = Math.min(tileWidth, width - x);
      const rowsInTile = Math.min(tileHeight, height - y);
      const elements = columnsInTile * rowsInTile;
      const tile = gunzipSync(
        data.subarray(heap + offset, heap + offset + length),
        { out: buffer.subarray(0, elements * size) }
      );
      if (tile.length !== elements * size) {
        throw new Error('The compressed image is not valid');
      }

      for (let j = 0; j < rowsInTile; j += 1) {
        let index = ((y + j) * width + x) * size;
        const first = j * columnsInTile;
        if (algorithm === 'GZIP_1') {
          output.set(
            tile.subarray(first * size, (first + columnsInTile) * size),
            index
          );
          continue;
        }
        // The first bytes of all the elements are together, then the second ones, etc.
        for (let i = first; i < first + columnsInTile; i += 1) {
          for (let byte = 0; byte < size; byte += 1) {
            output[index] = tile[i + byte * elements];
            index += 1;
          }
        }
      }
      row += 1;
    }
  }
  return output;
}
