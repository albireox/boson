/*
 *  @Author: José Sánchez-Gallego (gallegoj@uw.edu)
 *  @Date: 2026-12-24
 *  @Filename: readImage.ts
 *  @License: BSD 3-clause (http://www.opensource.org/licenses/BSD-3-Clause)
 */

import { getImageHeader, isCompressed, uncompress } from './compression';
import type Header from './Header';
import type { Extension } from './readFits';

export type Pixels =
  | Uint8Array
  | Int16Array
  | Uint16Array
  | Int32Array
  | Uint32Array
  | Float32Array
  | Float64Array;

export interface FitsImage {
  width: number;
  height: number;
  /** The values, by rows. The first row is the bottom of the image. */
  pixels: Pixels;
  header: Header;
}

function readElements(bytes: Uint8Array, bitpix: number, length: number) {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  let pixels: Pixels;
  switch (bitpix) {
    case 8:
      return bytes.slice(0, length);
    case 16:
      pixels = new Int16Array(length);
      for (let i = 0; i < length; i += 1) pixels[i] = view.getInt16(i * 2);
      return pixels;
    case 32:
      pixels = new Int32Array(length);
      for (let i = 0; i < length; i += 1) pixels[i] = view.getInt32(i * 4);
      return pixels;
    case 64:
      pixels = new Float64Array(length);
      for (let i = 0; i < length; i += 1) {
        pixels[i] = Number(view.getBigInt64(i * 8));
      }
      return pixels;
    case -32:
      pixels = new Float32Array(length);
      for (let i = 0; i < length; i += 1) pixels[i] = view.getFloat32(i * 4);
      return pixels;
    case -64:
      pixels = new Float64Array(length);
      for (let i = 0; i < length; i += 1) pixels[i] = view.getFloat64(i * 8);
      return pixels;
    default:
      throw new Error(`BITPIX ${bitpix} is not valid`);
  }
}

/** Calculates the real values from those in the file. */
function applyScale(pixels: Pixels, header: Header): Pixels {
  const bitpix = header.getNumber('BITPIX');
  const scale = header.getNumber('BSCALE', 1);
  const zero = header.getNumber('BZERO', 0);
  const blank = bitpix > 0 ? header.get('BLANK') : undefined;

  if (typeof blank !== 'number' && scale === 1) {
    if (zero === 0) return pixels;
    // FITS does not have unsigned integers, and uses these values instead.
    if (pixels instanceof Int16Array && zero === 2 ** 15) {
      const unsigned = new Uint16Array(pixels.buffer);
      for (let i = 0; i < unsigned.length; i += 1) unsigned[i] ^= 0x8000;
      return unsigned;
    }
    if (pixels instanceof Int32Array && zero === 2 ** 31) {
      const unsigned = new Uint32Array(pixels.buffer);
      for (let i = 0; i < unsigned.length; i += 1) unsigned[i] ^= 0x80000000;
      return unsigned;
    }
  }

  const isSmall = Math.abs(bitpix) <= 16;
  const scaled = isSmall
    ? new Float32Array(pixels.length)
    : new Float64Array(pixels.length);
  for (let i = 0; i < pixels.length; i += 1) {
    scaled[i] = pixels[i] === blank ? NaN : pixels[i] * scale + zero;
  }
  return scaled;
}

function hasImage(extension: Extension) {
  const { header } = extension;
  if (isCompressed(extension)) return header.getNumber('ZNAXIS', 0) >= 2;
  const type = header.get('XTENSION') ?? 'IMAGE';
  return type === 'IMAGE' && header.getNumber('NAXIS', 0) >= 2;
}

/** Reads the first image in the file. If it has more than two axes, only its first plane. */
export default function readImage(extensions: Extension[]): FitsImage {
  const extension = extensions.find(hasImage);
  if (!extension) throw new Error('The FITS file does not have images');

  const compressed = isCompressed(extension);
  const header = compressed
    ? getImageHeader(extension.header)
    : extension.header;
  const bytes = compressed ? uncompress(extension) : extension.data;

  const width = header.getNumber('NAXIS1');
  const height = header.getNumber('NAXIS2');
  const elements = readElements(
    bytes,
    header.getNumber('BITPIX'),
    width * height
  );
  return { width, height, pixels: applyScale(elements, header), header };
}
