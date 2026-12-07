import { existsSync, readFileSync } from "node:fs";

import { beforeAll, describe, expect, it } from "vitest";

import { readTensors } from "../app/lib/nn";
import {
  ACTIVATIONS,
  TumorCNN,
  conv3x3,
  denseInt8,
  maxPool2,
} from "../app/mri/cnn";
import type { Activation, Manifest } from "../app/mri/model";
import { SIZE, tinyModel, tinyScan } from "./mri-tiny";
import { decodeGrayPng } from "./png";

const identity = (x: number) => x;

describe("CNN building blocks", () => {
  // A 3×3, one-channel image: 1 2 3 / 4 5 6 / 7 8 9
  const image = Float32Array.from([1, 2, 3, 4, 5, 6, 7, 8, 9]);

  it("conv3x3 pads with zeros", () => {
    const ones = new Float32Array(9).fill(1);
    const out = conv3x3(image, 3, 1, ones, Float32Array.of(0), identity);
    expect([...out]).toEqual([12, 21, 16, 27, 45, 33, 24, 39, 28]);
  });

  it("conv3x3 slides the kernel without flipping it, as Keras does", () => {
    const topLeft = new Float32Array(9);
    topLeft[0] = 1; // kernel row 0, column 0
    const out = conv3x3(image, 3, 1, topLeft, Float32Array.of(0), identity);
    expect([...out]).toEqual([0, 0, 0, 0, 1, 2, 0, 4, 5]);
  });

  it("conv3x3 reads kernels as [row, column, in, out] and adds the bias", () => {
    // One pixel, two input channels, three filters: only the kernel's
    // center (row 1, column 1) touches it.
    const kernel = new Float32Array(3 * 3 * 2 * 3);
    const center = (1 * 3 + 1) * 2 * 3;
    kernel.set([1, 2, 3, 10, 20, 30], center);
    const bias = Float32Array.of(0.5, 0, -1);
    const out = conv3x3(Float32Array.of(2, 1), 1, 2, kernel, bias, identity);
    expect([...out]).toEqual([12.5, 24, 35]);
  });

  it("maxPool2 keeps the largest value in each 2×2 block", () => {
    const grid = Float32Array.from([
      1, 2, 5, 6, 3, 4, 7, 8, 9, 10, 13, 14, 11, 12, 15, 16,
    ]);
    expect([...maxPool2(grid, 4, 1)]).toEqual([4, 8, 12, 16]);
  });

  it("denseInt8 scales each output column", () => {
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

  it("uses Keras activations", () => {
    expect(ACTIVATIONS.relu(-2)).toBe(0);
    expect(ACTIVATIONS.elu(-1)).toBeCloseTo(Math.exp(-1) - 1, 12);
    expect(ACTIVATIONS.elu(3)).toBe(3);
    expect(ACTIVATIONS.tanh(0.5)).toBeCloseTo(Math.tanh(0.5), 12);
  });
});

// A plain reference implementation, written separately from cnn.ts: images
// are [row][column][channel] arrays and nothing is skipped or reused.
type Grid = number[][][];

function refConv(
  img: Grid,
  kernel: ArrayLike<number>,
  bias: ArrayLike<number>,
  act: (x: number) => number,
): Grid {
  const size = img.length;
  const inC = img[0][0].length;
  const outC = bias.length;
  return img.map((row, y) =>
    row.map((_, x) =>
      Array.from({ length: outC }, (_, f) => {
        let sum = bias[f];
        for (let dy = -1; dy <= 1; dy++) {
          for (let dx = -1; dx <= 1; dx++) {
            const [yy, xx] = [y + dy, x + dx];
            if (yy < 0 || xx < 0 || yy >= size || xx >= size) continue;
            for (let c = 0; c < inC; c++) {
              const k = (((dy + 1) * 3 + (dx + 1)) * inC + c) * outC + f;
              sum += img[yy][xx][c] * kernel[k];
            }
          }
        }
        return act(sum);
      }),
    ),
  );
}

function refPool(img: Grid): Grid {
  return Array.from({ length: img.length / 2 }, (_, y) =>
    Array.from({ length: img.length / 2 }, (_, x) =>
      img[2 * y][2 * x].map((_, c) =>
        Math.max(
          img[2 * y][2 * x][c],
          img[2 * y][2 * x + 1][c],
          img[2 * y + 1][2 * x][c],
          img[2 * y + 1][2 * x + 1][c],
        ),
      ),
    ),
  );
}

function refPredict(
  m: Manifest,
  t: ReturnType<typeof tinyModel>["tensors"],
  pixels: Float32Array,
): number {
  const { conv, dense, output } = m.activations;
  let img: Grid = Array.from({ length: SIZE }, (_, y) =>
    Array.from({ length: SIZE }, (_, x) => [pixels[y * SIZE + x]]),
  );
  for (const n of [1, 2, 3]) {
    img = refPool(
      refConv(img, t[`conv${n}.kernel`], t[`conv${n}.bias`], ACTIVATIONS[conv]),
    );
  }
  const x = img.flat(2); // channels last, as Keras flattens
  const [q, scale, bias] = [
    t["dense.kernel"],
    t["dense.scale"],
    t["dense.bias"],
  ];
  const hidden = Array.from(bias, (b, j) => {
    let sum = b;
    for (let i = 0; i < x.length; i++)
      sum += x[i] * q[i * bias.length + j] * scale[j];
    return ACTIVATIONS[dense](sum);
  });
  const [w, ob] = [t["out.kernel"], t["out.bias"]];
  const z = Array.from(ob, (b, j) =>
    hidden.reduce((s, h, i) => s + h * w[i * ob.length + j], b),
  );
  if (output === "sigmoid") return 1 / (1 + Math.exp(-z[0]));
  return Math.exp(z[1]) / (Math.exp(z[0]) + Math.exp(z[1]));
}

describe("TumorCNN", () => {
  const configs: [Activation, Activation, "sigmoid" | "softmax"][] = [
    ["relu", "relu", "sigmoid"],
    ["elu", "tanh", "softmax"],
    ["tanh", "elu", "sigmoid"],
  ];

  it.each(configs)(
    "%s conv, %s dense, %s output matches the reference",
    (conv, dense, output) => {
      const { manifest, tensors } = tinyModel(conv, dense, output);
      const model = new TumorCNN(manifest, tensors);
      for (const seed of [2, 3, 4]) {
        const scan = tinyScan(seed);
        const p = model.predict(scan);
        expect(p).toBeGreaterThan(0);
        expect(p).toBeLessThan(1);
        expect(p).toBeCloseTo(refPredict(manifest, tensors, scan), 5);
      }
    },
  );

  it("calls a tumor above 0.35 for sigmoid models, as eval_model.py does", () => {
    const { manifest, tensors } = tinyModel("relu", "relu", "sigmoid");
    const model = new TumorCNN(manifest, tensors);
    expect(model.hasTumor(0.35)).toBe(false);
    expect(model.hasTumor(0.3501)).toBe(true);
  });

  it("calls a tumor when it is the likelier class for softmax models", () => {
    const { manifest, tensors } = tinyModel("relu", "relu", "softmax");
    const model = new TumorCNN(manifest, tensors);
    expect(model.hasTumor(0.5)).toBe(false);
    expect(model.hasTumor(0.5001)).toBe(true);
  });

  it("fails clearly when a tensor is missing", () => {
    const { manifest, tensors } = tinyModel("relu", "relu", "sigmoid");
    delete tensors["dense.scale"];
    expect(() => new TumorCNN(manifest, tensors)).toThrow(
      "Missing tensor dense.scale",
    );
  });
});

// The parity tests need export_web.py's output; they skip until it's there.
const MODELS = new URL("../public/models/mri/", import.meta.url);
const FIXTURE = new URL("./fixtures/mri-parity.json", import.meta.url);
const exported =
  existsSync(FIXTURE) && existsSync(new URL("manifest.json", MODELS));

type ParityImage = {
  file: string;
  label: "no" | "yes";
  keras: number;
  shipped: number;
};

const fixture: { images: ParityImage[] } = exported
  ? JSON.parse(readFileSync(FIXTURE, "utf8"))
  : { images: [] };

// A few of each class. Each forward pass takes about a second, so not all 253.
const sample = [
  ...fixture.images.filter((i) => i.label === "no").slice(0, 3),
  ...fixture.images.filter((i) => i.label === "yes").slice(0, 3),
];

describe.skipIf(!exported)("MRI CNN matches Python", () => {
  let model: TumorCNN;

  beforeAll(() => {
    const manifest: Manifest = JSON.parse(
      readFileSync(new URL("manifest.json", MODELS), "utf8"),
    );
    const bytes = new Uint8Array(readFileSync(new URL(manifest.file, MODELS)))
      .buffer;
    model = new TumorCNN(manifest, readTensors(bytes, manifest.tensors));
  });

  const pixels = (file: string) => {
    const png = decodeGrayPng(readFileSync(new URL(file, MODELS)));
    return Float32Array.from(png.pixels, (v) => v / 255);
  };

  it("has 253 images, each a 224×224 grayscale PNG", () => {
    expect(fixture.images).toHaveLength(253);
    const png = decodeGrayPng(
      readFileSync(new URL(fixture.images[0].file, MODELS)),
    );
    expect([png.width, png.height]).toEqual([224, 224]);
  });

  // One test, not it.each: before the export exists the sample is empty.
  it("scores sampled images like the NumPy reference and Keras", () => {
    expect(sample).toHaveLength(6);
    for (const image of sample) {
      const p = model.predict(pixels(image.file));
      expect(p, image.file).toBeCloseTo(image.shipped, 4);
      expect(model.hasTumor(p), image.file).toBe(model.hasTumor(image.keras));
    }
  }, 30_000);
});
