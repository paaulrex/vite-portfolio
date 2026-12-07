/** A tiny, randomly weighted model in the exported MRI format, so the full
 * forward pass and the loader can be tested before the real export exists. */
import type { Tensors, TensorSpec } from "../app/lib/nn";
import type { Activation, Manifest } from "../app/mri/model";

export const SIZE = 16;
const CONV = [3, 2, 4]; // filters per conv layer; the input has 1 channel
const HIDDEN = 5;

/** Deterministic numbers in [0, 1), so failures reproduce. */
export function random(seed: number): () => number {
  let s = seed;
  return () => (s = (s * 1664525 + 1013904223) >>> 0) / 2 ** 32;
}

type Spec = { name: string; data: Float32Array | Int8Array; shape: number[] };

export function tinyModel(
  conv: Activation,
  dense: Activation,
  output: "sigmoid" | "softmax",
  seed = 1,
): { manifest: Manifest; tensors: Tensors; bin: Uint8Array } {
  const rand = random(seed);
  const floats = (n: number, scale = 1) =>
    Float32Array.from({ length: n }, () => (rand() * 2 - 1) * scale);

  const specs: Spec[] = [];
  let inC = 1;
  CONV.forEach((outC, i) => {
    const kernel = floats(9 * inC * outC, 0.6);
    specs.push({
      name: `conv${i + 1}.kernel`,
      data: kernel,
      shape: [3, 3, inC, outC],
    });
    specs.push({
      name: `conv${i + 1}.bias`,
      data: floats(outC, 0.1),
      shape: [outC],
    });
    inC = outC;
  });
  const features = (SIZE / 8) ** 2 * inC;
  const q = Int8Array.from({ length: features * HIDDEN }, () =>
    Math.round((rand() * 2 - 1) * 127),
  );
  specs.push({ name: "dense.kernel", data: q, shape: [features, HIDDEN] });
  specs.push({
    name: "dense.scale",
    data: floats(HIDDEN, 0.01).map(Math.abs),
    shape: [HIDDEN],
  });
  specs.push({
    name: "dense.bias",
    data: floats(HIDDEN, 0.1),
    shape: [HIDDEN],
  });
  const outs = output === "sigmoid" ? 1 : 2;
  specs.push({
    name: "out.kernel",
    data: floats(HIDDEN * outs),
    shape: [HIDDEN, outs],
  });
  specs.push({ name: "out.bias", data: floats(outs, 0.1), shape: [outs] });

  // Pack them back to back at 4-byte-aligned offsets, as export_web.py does
  const tensors: TensorSpec[] = [];
  let offset = 0;
  for (const { name, data, shape } of specs) {
    offset = Math.ceil(offset / 4) * 4;
    const dtype = data instanceof Int8Array ? "int8" : "float32";
    tensors.push({ name, dtype, shape, offset, length: data.byteLength });
    offset += data.byteLength;
  }
  const bin = new Uint8Array(Math.ceil(offset / 4) * 4);
  specs.forEach(({ data }, i) =>
    bin.set(new Uint8Array(data.buffer), tensors[i].offset),
  );

  const manifest: Manifest = {
    version: 1,
    model: `${conv}_${dense}_${output}`,
    activations: { conv, dense, output },
    decision:
      output === "sigmoid"
        ? { output: "sigmoid", threshold: 0.35 }
        : { output: "softmax" },
    inputSize: SIZE,
    classes: ["no", "yes"],
    file: "model.bin",
    sizeBytes: bin.byteLength,
    tensors,
  };
  return {
    manifest,
    tensors: Object.fromEntries(specs.map((s) => [s.name, s.data])),
    bin,
  };
}

/** A SIZE × SIZE "scan" in 0–1, with a dark border like a real MRI. */
export function tinyScan(seed = 2): Float32Array {
  const rand = random(seed);
  return Float32Array.from({ length: SIZE * SIZE }, (_, i) => {
    const y = Math.floor(i / SIZE);
    const x = i % SIZE;
    const edge = y < 2 || x < 2 || y >= SIZE - 2 || x >= SIZE - 2;
    return edge ? 0 : Math.round(rand() * 255) / 255;
  });
}
