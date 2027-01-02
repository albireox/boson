/*
 *  @Author: José Sánchez-Gallego (gallegoj@uw.edu)
 *  @Date: 2026-12-24
 *  @Filename: readImage.test.ts
 *  @License: BSD 3-clause (http://www.opensource.org/licenses/BSD-3-Clause)
 */

import { describe, expect, it } from 'vite-plus/test';
import decodeRice from './decodeRice';
import { GZIP_1, GZIP_2, QUANTIZED, RICE_1 } from './fixtures';
import Header from './Header';
import readFits from './readFits';
import readImage from './readImage';

/** Creates a file with one extension. */
function createFile(cards: string[], data: ArrayBuffer = new ArrayBuffer(0)) {
  const header = [...cards, 'END'].map((card) => card.padEnd(80)).join('');
  const size = (length: number) => Math.ceil(length / 2880) * 2880;
  const start = size(header.length);
  const file = new Uint8Array(start + size(data.byteLength));
  file.set(new TextEncoder().encode(header.padEnd(start)));
  file.set(new Uint8Array(data), start);
  return file;
}

function createImage(bitpix: number, values: number[], extra: string[] = []) {
  const size = Math.abs(bitpix) / 8;
  const view = new DataView(new ArrayBuffer(values.length * size));
  values.forEach((value, i) => {
    if (bitpix === 8) view.setUint8(i, value);
    if (bitpix === 16) view.setInt16(i * size, value);
    if (bitpix === 32) view.setInt32(i * size, value);
    if (bitpix === 64) view.setBigInt64(i * size, BigInt(value));
    if (bitpix === -32) view.setFloat32(i * size, value);
    if (bitpix === -64) view.setFloat64(i * size, value);
  });
  const cards = [
    'SIMPLE  = T',
    `BITPIX  = ${bitpix}`,
    'NAXIS   = 2',
    `NAXIS1  = ${values.length / 2}`,
    'NAXIS2  = 2',
    ...extra,
  ];
  return createFile(cards, view.buffer);
}

const read = (file: Uint8Array) => readImage(readFits(file));

function decode(text: string) {
  return Uint8Array.from(atob(text), (character) => character.charCodeAt(0));
}

describe('readImage', () => {
  it.each([
    [8, Uint8Array],
    [16, Int16Array],
    [32, Int32Array],
    [64, Float64Array],
    [-32, Float32Array],
    [-64, Float64Array],
  ])('reads images with BITPIX %i', (bitpix, type) => {
    const values = bitpix === 8 ? [0, 1, 2, 255] : [0, 1, -2, 100];
    const image = read(createImage(bitpix, values));
    expect(image).toMatchObject({ width: 2, height: 2 });
    expect(image.pixels).toBeInstanceOf(type);
    expect([...image.pixels]).toEqual(values);
  });

  it('reads unsigned integers', () => {
    const { pixels } = read(
      createImage(16, [-32768, 32767], ['BZERO   = 32768', 'BSCALE  = 1'])
    );
    expect(pixels).toEqual(new Uint16Array([0, 65535]));
    expect(
      read(createImage(32, [-(2 ** 31), 0], ['BZERO   = 2147483648'])).pixels
    ).toEqual(new Uint32Array([0, 2 ** 31]));
  });

  it('applies the scale, except to the undefined values', () => {
    const cards = ['BSCALE  = 0.5', 'BZERO   = 10', 'BLANK   = -1'];
    expect([...read(createImage(16, [4, -1], cards)).pixels]).toEqual([
      12,
      NaN,
    ]);
  });

  it.each([
    ['GZIP_1', GZIP_1],
    ['GZIP_2', GZIP_2],
  ])('reads images compressed with %s', (_, text) => {
    const { width, height, pixels, header } = read(decode(text));
    expect([width, height]).toEqual([24, 16]);
    expect(pixels).toEqual(
      Uint16Array.from({ length: 384 }, (_v, i) => i * 150)
    );

    expect(header.get('CAMNAME')).toBe('gfa1n');
    expect(header.get('BITPIX')).toBe(16);
    expect(header.get('NAXIS1')).toBe(24);
    expect(header.get('XTENSION')).toBe('IMAGE');
    expect(
      header.cards.filter(({ keyword }) => /^(Z|T[A-Z]+\d)/.test(keyword))
    ).toEqual([]);
  });

  it('reads images compressed with RICE_1', () => {
    const expected = Uint16Array.from({ length: 384 }, (_, i) => {
      const [x, y] = [i % 24, Math.floor(i / 24)];
      const noise = (x * 7919 + y * 104729) % 65536;
      if (y < 5) return 1000;
      return y < 10 ? noise : 1000 + (noise % 50);
    });
    expect(read(decode(RICE_1)).pixels).toEqual(expected);
  });

  it('reads quantised images', () => {
    const { pixels, header } = read(decode(QUANTIZED));
    expect(pixels).toBeInstanceOf(Float32Array);
    expect(pixels).toHaveLength(384);
    pixels.forEach((value, i) => {
      const [x, y] = [i % 24, Math.floor(i / 24)];
      if (y === 5 && x === 2) expect(value).toBeNaN();
      else if (y === 3) expect(value).toBe(7.25);
      else {
        const expected = 1000 + ((x * 7919 + y * 104729) % 50) / 4;
        // It is rounded to a fraction of the noise.
        expect(Math.abs(value - expected)).toBeLessThan(0.5);
      }
    });
    expect(header.get('BITPIX')).toBe(-32);
    expect(header.get('ZBLANK')).toBeUndefined();

    const dithered = readFits(decode(QUANTIZED));
    dithered[1].header.cards.push({
      keyword: 'ZQUANTIZ',
      value: 'SUBTRACTIVE_DITHER_1',
      comment: '',
    });
    const other = {
      ...dithered[1],
      header: new Header(dithered[1].header.cards),
    };
    expect(() => readImage([other])).toThrow('are not supported');
  });

  it.each([
    [1, [0x05, 0x00], [5, 5, 5]],
    // The differences are 1, -1, and 0: codes 2, 1, and 0, after 001 (no extra bits).
    [1, [0x05, 0b00100101, 0b10000000], [6, 5, 5]],
    [4, [0xff, 0xff, 0xff, 0xfe, 0x00], [-2, -2, -2]],
  ])('uncompresses integers of %i bytes', (size, bytes, expected) => {
    const output = new Int32Array(3);
    decodeRice(new Uint8Array(bytes), output, size, 32);
    expect([...output]).toEqual(expected);
  });

  it('does not accept incomplete tiles', () => {
    const output = new Int32Array(3);
    const input = new Uint8Array([5, 0b00100000]);
    expect(() => decodeRice(input, output, 1, 32)).toThrow('not valid');
    expect(() => decodeRice(input, output, 3, 32)).toThrow('not valid');
  });

  it('explains what is not valid', () => {
    const image = createImage(16, [1, 2]);
    expect(() => read(new Uint8Array(5000))).toThrow('not a FITS file');
    expect(() => read(new Uint8Array(0))).toThrow('not a FITS file');
    expect(() => read(image.subarray(0, 2880))).toThrow('not complete');
    expect(() => read(image.subarray(0, 160))).toThrow('not complete');
    expect(() =>
      read(createFile(['SIMPLE  = T', 'BITPIX  = 8', 'NAXIS   = 0']))
    ).toThrow('does not have images');

    const compressed = readFits(decode(GZIP_1));
    for (const card of compressed[1].header.cards) {
      if (card.keyword === 'ZCMPTYPE') card.value = 'PLIO_1';
    }
    expect(() => readImage(compressed)).toThrow('PLIO_1 are not supported');
  });
});
