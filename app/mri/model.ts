import { readBytes } from "~/lib/download";
import { readTensors, type TensorSpec } from "~/lib/nn";
import { TumorCNN } from "./cnn";

export type Activation = "relu" | "tanh" | "elu";

export type Manifest = {
  version: number;
  model: string;
  activations: {
    conv: Activation;
    dense: Activation;
    output: "sigmoid" | "softmax";
  };
  decision: { output: "sigmoid"; threshold: number } | { output: "softmax" };
  inputSize: number;
  classes: ["no", "yes"];
  file: string;
  sizeBytes: number;
  tensors: TensorSpec[];
};

export type EvalImage = { file: string; label: "no" | "yes"; source: string };

export const MRI_BASE = "/models/mri/";

async function get(file: string): Promise<Response> {
  const res = await fetch(MRI_BASE + file);
  if (!res.ok) throw new Error(`${file}: HTTP ${res.status}`);
  return res;
}

export async function loadModel(
  onProgress: (fraction: number) => void = () => {},
): Promise<TumorCNN> {
  const m: Manifest = await (await get("manifest.json")).json();
  let received = 0;
  const buffer = await readBytes(await get(m.file), (n) => {
    received += n;
    onProgress(Math.min(1, received / m.sizeBytes));
  });
  return new TumorCNN(m, readTensors(buffer, m.tensors));
}

export async function loadImages(): Promise<EvalImage[]> {
  return (await get("images.json")).json();
}

export async function readPixels(file: string): Promise<Float32Array> {
  const blob = await (await get(file)).blob();
  const bitmap = await createImageBitmap(blob, {
    colorSpaceConversion: "none",
  });
  const canvas = new OffscreenCanvas(bitmap.width, bitmap.height);
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Canvas 2D is not available");
  ctx.drawImage(bitmap, 0, 0);
  const { data } = ctx.getImageData(0, 0, bitmap.width, bitmap.height);
  const pixels = new Float32Array(bitmap.width * bitmap.height);
  for (let i = 0; i < pixels.length; i++) pixels[i] = data[i * 4] / 255;
  return pixels;
}
