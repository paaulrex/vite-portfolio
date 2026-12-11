import {
  dense,
  f32,
  i8,
  layer,
  sigmoid,
  softmax,
  type Layer,
  type Tensors,
} from "~/lib/nn";
import type { Activation, Manifest } from "./model";

export const ACTIVATIONS: Record<Activation, (x: number) => number> = {
  relu: (x) => (x > 0 ? x : 0),
  tanh: Math.tanh,
  elu: (x) => (x > 0 ? x : Math.expm1(x)),
};

export function conv3x3(
  input: Float32Array,
  size: number,
  inChannels: number,
  kernel: Float32Array,
  bias: Float32Array,
  act: (x: number) => number,
): Float32Array {
  const outChannels = bias.length;
  const out = new Float32Array(size * size * outChannels);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const o = (y * size + x) * outChannels;
      out.set(bias, o);
      for (let ky = 0; ky < 3; ky++) {
        const iy = y + ky - 1;
        if (iy < 0 || iy >= size) continue;
        for (let kx = 0; kx < 3; kx++) {
          const ix = x + kx - 1;
          if (ix < 0 || ix >= size) continue;
          const i = (iy * size + ix) * inChannels;
          const k = (ky * 3 + kx) * inChannels * outChannels;
          for (let c = 0; c < inChannels; c++) {
            const v = input[i + c];
            if (v === 0) continue;
            const kc = k + c * outChannels;
            for (let f = 0; f < outChannels; f++) {
              out[o + f] += v * kernel[kc + f];
            }
          }
        }
      }
      for (let f = 0; f < outChannels; f++) out[o + f] = act(out[o + f]);
    }
  }
  return out;
}

export function maxPool2(
  input: Float32Array,
  size: number,
  channels: number,
): Float32Array {
  const half = size / 2;
  const out = new Float32Array(half * half * channels).fill(-Infinity);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const i = (y * size + x) * channels;
      const o = ((y >> 1) * half + (x >> 1)) * channels;
      for (let c = 0; c < channels; c++) {
        if (input[i + c] > out[o + c]) out[o + c] = input[i + c];
      }
    }
  }
  return out;
}

export function denseInt8(
  x: Float32Array,
  q: Int8Array,
  scale: Float32Array,
  bias: Float32Array,
): Float64Array {
  const n = bias.length;
  const sums = new Float64Array(n);
  for (let i = 0; i < x.length; i++) {
    const v = x[i];
    if (v === 0) continue;
    for (let j = 0, k = i * n; j < n; j++, k++) sums[j] += v * q[k];
  }
  return sums.map((s, j) => s * scale[j] + bias[j]);
}

type Conv = { kernel: Float32Array; bias: Float32Array };

export class TumorCNN {
  readonly manifest: Manifest;
  private readonly convs: Conv[];
  private readonly q: Int8Array;
  private readonly scale: Float32Array;
  private readonly bias: Float32Array;
  private readonly out: Layer;

  constructor(manifest: Manifest, t: Tensors) {
    this.manifest = manifest;
    this.convs = [1, 2, 3].map((n) => ({
      kernel: f32(t, `conv${n}.kernel`),
      bias: f32(t, `conv${n}.bias`),
    }));
    this.q = i8(t, "dense.kernel");
    this.scale = f32(t, "dense.scale");
    this.bias = f32(t, "dense.bias");
    this.out = layer(t, "out");
  }

  predict(pixels: Float32Array): number {
    const { conv, dense: denseAct, output } = this.manifest.activations;
    let x = pixels;
    let size = this.manifest.inputSize;
    let channels = 1;
    for (const { kernel, bias } of this.convs) {
      const act = ACTIVATIONS[conv];
      x = maxPool2(
        conv3x3(x, size, channels, kernel, bias, act),
        size,
        bias.length,
      );
      size /= 2;
      channels = bias.length;
    }
    const hidden = denseInt8(x, this.q, this.scale, this.bias).map(
      ACTIVATIONS[denseAct],
    );
    const z = dense(hidden, this.out);
    return output === "sigmoid" ? sigmoid(z[0]) : softmax([z[0], z[1]])[1];
  }

  get threshold(): number {
    const { decision } = this.manifest;
    return decision.output === "sigmoid" ? decision.threshold : 0.5;
  }

  hasTumor(p: number): boolean {
    return p > this.threshold;
  }
}
