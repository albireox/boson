/*
 *  @Author: José Sánchez-Gallego (gallegoj@uw.edu)
 *  @Date: 2026-12-24
 *  @Filename: compression.ts
 *  @License: BSD 3-clause (http://www.opensource.org/licenses/BSD-3-Clause)
 */

import { gunzipSync } from 'fflate';
import decodeRice from './decodeRice';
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
      !/^Z(IMAGE|SIMPLE|EXTEND|BLOCKED|CMPTYPE|TILE\d+|NAME\d+|VAL\d+|HECKSUM|DATASUM|QUANTIZ|DITHER0|BLANK|SCALE|ZERO)$/.test(
        keyword
      )
    ) {
      cards.push(card);
    }
  }
  return new Header(cards);
}

/** Writes the elements as in a file, starting with the most significant byte. */
function writeElements(elements: Int32Array, size: number, tile: Uint8Array) {
  let index = 0;
  for (const element of elements) {
    for (let shift = (size - 1) * 8; shift >= 0; shift -= 8) {
      tile[index] = element >> shift;
      index += 1;
    }
  }
}

/**
 * Calculates the values with decimals from the integers, as `writeElements`. See section
 * 10.2 of the standard.
 */
function writeQuantized(
  elements: Int32Array,
  { scale, zero, blank }: { scale: number; zero: number; blank: unknown },
  size: number,
  tile: Uint8Array
) {
  const view = new DataView(tile.buffer, tile.byteOffset, tile.byteLength);
  for (let i = 0; i < elements.length; i += 1) {
    const value = elements[i] === blank ? NaN : elements[i] * scale + zero;
    if (size === 4) view.setFloat32(i * 4, value);
    else view.setFloat64(i * 8, value);
  }
}

/** The value of a parameter of the algorithm, which are pairs of keywords. */
function getParameter(header: Header, name: string, defaultValue: number) {
  const card = header.cards.find(
    ({ keyword, value }) => /^ZNAME\d+$/.test(keyword) && value === name
  );
  return card
    ? header.getNumber(card.keyword.replace('ZNAME', 'ZVAL'))
    : defaultValue;
}

/** The length of a tile, and its position in the heap. */
function getLocation(view: DataView, row: number, { offset, type }: Column) {
  const start = row + offset;
  return type === 'P'
    ? [view.getUint32(start), view.getUint32(start + 4)]
    : [Number(view.getBigUint64(start)), Number(view.getBigUint64(start + 8))];
}

/** Uncompresses the first plane of the image, and returns it as it would be in a file. */
export function uncompress({ header, data }: Extension) {
  const algorithm = header.get('ZCMPTYPE');
  const isRice = algorithm === 'RICE_1' || algorithm === 'RICE_ONE';
  if (!isRice && algorithm !== 'GZIP_1' && algorithm !== 'GZIP_2') {
    throw new Error(`Images compressed with ${algorithm} are not supported`);
  }

  const columns = getColumns(header);
  const column = columns.get('COMPRESSED_DATA');
  if (!column || (column.type !== 'P' && column.type !== 'Q')) {
    throw new Error('The compressed image is not valid');
  }
  // The algorithm is only for integers. Those with decimals are rounded before, with a
  // different scale for each tile.
  const bitpix = header.getNumber('ZBITPIX');
  const scaleColumn = columns.get('ZSCALE');
  const zeroColumn = columns.get('ZZERO');
  const isQuantized = scaleColumn !== undefined || (isRice && bitpix < 0);
  const method = header.get('ZQUANTIZ') ?? 'NO_DITHER';
  if (
    isQuantized &&
    (!isRice ||
      bitpix > 0 ||
      method !== 'NO_DITHER' ||
      scaleColumn?.type !== 'D' ||
      zeroColumn?.type !== 'D')
  ) {
    throw new Error('Images quantised in this way are not supported');
  }
  // The tiles that cannot be rounded, for example if all their values are the same.
  const exactColumn = columns.get('GZIP_COMPRESSED_DATA');
  const blank = header.get('ZBLANK');
  const pixelSize = getParameter(header, 'BYTEPIX', 4);
  const blockSize = getParameter(header, 'BLOCKSIZE', 32);

  const size = Math.abs(bitpix) / 8;
  const width = header.getNumber('ZNAXIS1');
  const height = header.getNumber('ZNAXIS2');
  const tileWidth = header.getNumber('ZTILE1', width);
  const tileHeight = header.getNumber('ZTILE2', 1);
  const rowSize = header.getNumber('NAXIS1');
  const heap = header.getNumber('THEAP', rowSize * header.getNumber('NAXIS2'));

  const view = new DataView(data.buffer, data.byteOffset, data.byteLength);
  const output = new Uint8Array(width * height * size);
  const buffer = new Uint8Array(tileWidth * tileHeight * size);
  const integers = new Int32Array(isRice ? tileWidth * tileHeight : 0);

  let row = 0;
  for (let y = 0; y < height; y += tileHeight) {
    for (let x = 0; x < width; x += tileWidth) {
      let [length, offset] = getLocation(view, row * rowSize, column);
      const isExact = length === 0 && isQuantized && exactColumn !== undefined;
      if (isExact) {
        [length, offset] = getLocation(view, row * rowSize, exactColumn);
      }
      if (length === 0) {
        throw new Error(
          'The compressed image has tiles that are not supported'
        );
      }

      // The last tiles can be smaller.
      const columnsInTile = Math.min(tileWidth, width - x);
      const rowsInTile = Math.min(tileHeight, height - y);
      const elements = columnsInTile * rowsInTile;
      const compressed = data.subarray(heap + offset, heap + offset + length);
      let tile = buffer.subarray(0, elements * size);
      if (isRice && !isExact) {
        const values = integers.subarray(0, elements);
        decodeRice(compressed, values, pixelSize, blockSize);
        if (isQuantized && scaleColumn && zeroColumn) {
          const scaling = {
            scale: view.getFloat64(row * rowSize + scaleColumn.offset),
            zero: view.getFloat64(row * rowSize + zeroColumn.offset),
            blank,
          };
          writeQuantized(values, scaling, size, tile);
        } else {
          writeElements(values, size, tile);
        }
      } else {
        tile = gunzipSync(compressed, { out: tile });
      }
      if (tile.length !== elements * size) {
        throw new Error('The compressed image is not valid');
      }

      for (let j = 0; j < rowsInTile; j += 1) {
        let index = ((y + j) * width + x) * size;
        const first = j * columnsInTile;
        if (algorithm !== 'GZIP_2') {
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
