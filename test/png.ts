/** Decodes the 8-bit grayscale, non-interlaced PNGs export_web.py writes, so
 * tests can read the same pixels the browser gets from a canvas. */
import { inflateSync } from 'node:zlib';

export function decodeGrayPng(png: Buffer): {
  width: number;
  height: number;
  pixels: Uint8Array;
} {
  let width = 0;
  let height = 0;
  const idat: Buffer[] = [];
  for (let pos = 8; pos < png.length; ) {
    const length = png.readUInt32BE(pos);
    const type = png.toString('latin1', pos + 4, pos + 8);
    const data = png.subarray(pos + 8, pos + 8 + length);
    if (type === 'IHDR') {
      width = data.readUInt32BE(0);
      height = data.readUInt32BE(4);
      const [depth, color, , , interlace] = data.subarray(8);
      if (depth !== 8 || color !== 0 || interlace !== 0) {
        throw new Error('Expected an 8-bit grayscale, non-interlaced PNG');
      }
    } else if (type === 'IDAT') {
      idat.push(data);
    } else if (type === 'IEND') {
      break;
    }
    pos += 12 + length;
  }

  // Each row is a filter byte followed by `width` bytes (one per pixel).
  const raw = inflateSync(Buffer.concat(idat));
  const pixels = new Uint8Array(width * height);
  for (let y = 0; y < height; y++) {
    const filter = raw[y * (width + 1)];
    for (let x = 0; x < width; x++) {
      const i = y * width + x;
      const left = x > 0 ? pixels[i - 1] : 0;
      const up = y > 0 ? pixels[i - width] : 0;
      const upLeft = x > 0 && y > 0 ? pixels[i - width - 1] : 0;
      const value = raw[y * (width + 1) + 1 + x];
      pixels[i] = (value + predict(filter, left, up, upLeft)) & 255;
    }
  }
  return { width, height, pixels };
}

/** The value a PNG row filter adds back to each byte. */
function predict(filter: number, left: number, up: number, upLeft: number) {
  switch (filter) {
    case 0:
      return 0;
    case 1:
      return left;
    case 2:
      return up;
    case 3:
      return (left + up) >> 1;
    case 4:
      return paeth(left, up, upLeft);
    default:
      throw new Error(`Unknown PNG filter ${filter}`);
  }
}

function paeth(a: number, b: number, c: number): number {
  const p = a + b - c;
  const pa = Math.abs(p - a);
  const pb = Math.abs(p - b);
  const pc = Math.abs(p - c);
  if (pa <= pb && pa <= pc) return a;
  return pb <= pc ? b : c;
}
