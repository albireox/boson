/*
 *  @Author: José Sánchez-Gallego (gallegoj@uw.edu)
 *  @Date: 2026-12-24
 *  @Filename: decodeRice.ts
 *  @License: BSD 3-clause (http://www.opensource.org/licenses/BSD-3-Clause)
 */

// For each size of the integers, in bytes: the number of bits of the code that says how a
// block is stored, and the code of the blocks that are not compressed.
const PARAMETERS: Record<number, [codeBits: number, rawCode: number]> = {
  1: [3, 6],
  2: [4, 14],
  4: [5, 25],
};

/**
 * Uncompresses a tile with the Rice algorithm, which stores the differences between
 * consecutive pixels. See section 10.4.1 of the FITS standard. The results are signed.
 */
export default function decodeRice(
  input: Uint8Array,
  output: Int32Array,
  bytesPerPixel: number,
  blockSize: number
) {
  const parameters = PARAMETERS[bytesPerPixel];
  if (!parameters || !(blockSize > 0)) {
    throw new Error('The compressed image is not valid');
  }
  const [codeBits, rawCode] = parameters;
  const pixelBits = bytesPerPixel * 8;
  const unusedBits = 32 - pixelBits;

  let position = 0;
  let byte = 0;
  /** Bits of `byte` that have not been read. */
  let available = 0;

  const readByte = () => {
    if (position >= input.length) {
      throw new Error('The compressed image is not valid');
    }
    byte = input[position];
    position += 1;
    available = 8;
  };

  const readBits = (count: number) => {
    let value = 0;
    let missing = count;
    while (missing > 0) {
      if (available === 0) readByte();
      const bits = Math.min(missing, available);
      available -= bits;
      missing -= bits;
      value = (value << bits) | ((byte >> available) & ((1 << bits) - 1));
    }
    return value;
  };

  /** Counts the zeros until the next one, which is also read. */
  const countZeros = () => {
    let zeros = 0;
    for (;;) {
      if (available === 0) readByte();
      const rest = byte & ((1 << available) - 1);
      if (rest !== 0) {
        const last = 31 - Math.clz32(rest);
        zeros += available - 1 - last;
        available = last;
        return zeros;
      }
      zeros += available;
      available = 0;
    }
  };

  let pixel = readBits(pixelBits);
  for (let start = 0; start < output.length; start += blockSize) {
    const end = Math.min(start + blockSize, output.length);
    // If it is -1 all the differences are zero.
    const code = readBits(codeBits) - 1;
    for (let i = start; i < end; i += 1) {
      if (code >= 0) {
        const value =
          code === rawCode
            ? readBits(pixelBits)
            : (countZeros() << code) | readBits(code);
        // The differences 0, -1, 1, -2, 2, etc. are stored as 0, 1, 2, 3, 4, etc.
        pixel += value & 1 ? ~(value >>> 1) : value >>> 1;
      }
      // They overflow, as integers of the size of the pixels do.
      pixel = (pixel << unusedBits) >> unusedBits;
      output[i] = pixel;
    }
  }
}
