import { existsSync, readFileSync } from 'node:fs';

import { beforeAll, describe, expect, it } from 'vitest';

import { readTensors } from '../app/lib/nn';
import {
  ACTIVATIONS,
  TumorCNN,
  conv3x3,
  denseInt8,
  maxPool2,
} from '../app/mri/cnn';
import type { Manifest } from '../app/mri/model';
import { decodeGrayPng } from './png';

const identity = (x: number) => x;

describe('CNN building blocks', () => {
  // A 3×3, one-channel image: 1 2 3 / 4 5 6 / 7 8 9
  const image = Float32Array.from([1, 2, 3, 4, 5, 6, 7, 8, 9]);

  it('conv3x3 pads with zeros', () => {
    const ones = new Float32Array(9).fill(1);
    const out = conv3x3(image, 3, 1, ones, Float32Array.of(0), identity);
    expect([...out]).toEqual([12, 21, 16, 27, 45, 33, 24, 39, 28]);
  });

  it('conv3x3 slides the kernel without flipping it, as Keras does', () => {
    const topLeft = new Float32Array(9);
    topLeft[0] = 1; // kernel row 0, column 0
    const out = conv3x3(image, 3, 1, topLeft, Float32Array.of(0), identity);
    expect([...out]).toEqual([0, 0, 0, 0, 1, 2, 0, 4, 5]);
  });

  it('conv3x3 reads kernels as [row, column, in, out] and adds the bias', () => {
    // One pixel, two input channels, three filters: only the kernel's
    // center (row 1, column 1) touches it.
    const kernel = new Float32Array(3 * 3 * 2 * 3);
    const center = (1 * 3 + 1) * 2 * 3;
    kernel.set([1, 2, 3, 10, 20, 30], center);
    const bias = Float32Array.of(0.5, 0, -1);
    const out = conv3x3(Float32Array.of(2, 1), 1, 2, kernel, bias, identity);
    expect([...out]).toEqual([12.5, 24, 35]);
  });

  it('maxPool2 keeps the largest value in each 2×2 block', () => {
    const grid = Float32Array.from([
      1, 2, 5, 6, 3, 4, 7, 8, 9, 10, 13, 14, 11, 12, 15, 16,
    ]);
    expect([...maxPool2(grid, 4, 1)]).toEqual([4, 8, 12, 16]);
  });

  it('denseInt8 scales each output column', () => {
    // x · Q = [1·1 + 2·3, 1·-2 + 2·4] = [7, 6]
    const q = Int8Array.from([1, -2, 3, 4]);
    const out = denseInt8(
      Float32Array.of(1, 2),
      q,
      Float32Array.of(0.5, 2),
      Float32Array.of(1, 0),
    );
    expect([...out]).toEqual([4.5, 12]);
  });

  it('uses Keras activations', () => {
    expect(ACTIVATIONS.relu(-2)).toBe(0);
    expect(ACTIVATIONS.elu(-1)).toBeCloseTo(Math.exp(-1) - 1, 12);
    expect(ACTIVATIONS.elu(3)).toBe(3);
    expect(ACTIVATIONS.tanh(0.5)).toBeCloseTo(Math.tanh(0.5), 12);
  });
});

// The parity tests need export_web.py's output; they skip until it's there.
const MODELS = new URL('../public/models/mri/', import.meta.url);
const FIXTURE = new URL('./fixtures/mri-parity.json', import.meta.url);
const exported =
  existsSync(FIXTURE) && existsSync(new URL('manifest.json', MODELS));

type ParityImage = {
  file: string;
  label: 'no' | 'yes';
  keras: number;
  shipped: number;
};

const fixture: { images: ParityImage[] } = exported
  ? JSON.parse(readFileSync(FIXTURE, 'utf8'))
  : { images: [] };

// A few of each class. Each forward pass takes about a second, so not all 253.
const sample = [
  ...fixture.images.filter((i) => i.label === 'no').slice(0, 3),
  ...fixture.images.filter((i) => i.label === 'yes').slice(0, 3),
];

describe.skipIf(!exported)('MRI CNN matches Python', () => {
  let model: TumorCNN;

  beforeAll(() => {
    const manifest: Manifest = JSON.parse(
      readFileSync(new URL('manifest.json', MODELS), 'utf8'),
    );
    const bytes = new Uint8Array(readFileSync(new URL(manifest.file, MODELS)))
      .buffer;
    model = new TumorCNN(manifest, readTensors(bytes, manifest.tensors));
  });

  const pixels = (file: string) => {
    const png = decodeGrayPng(readFileSync(new URL(file, MODELS)));
    return Float32Array.from(png.pixels, (v) => v / 255);
  };

  it('has 253 images, each a 224×224 grayscale PNG', () => {
    expect(fixture.images).toHaveLength(253);
    const png = decodeGrayPng(
      readFileSync(new URL(fixture.images[0].file, MODELS)),
    );
    expect([png.width, png.height]).toEqual([224, 224]);
  });

  // One test, not it.each: before the export exists the sample is empty.
  it('scores sampled images like the NumPy reference and Keras', () => {
    expect(sample).toHaveLength(6);
    for (const image of sample) {
      const p = model.predict(pixels(image.file));
      expect(p, image.file).toBeCloseTo(image.shipped, 4);
      expect(model.hasTumor(p), image.file).toBe(model.hasTumor(image.keras));
    }
  }, 30_000);
});
