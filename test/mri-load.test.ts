import { afterEach, describe, expect, it, vi } from "vitest";

import { TumorCNN } from "../app/mri/cnn";
import { loadImages, loadModel, type EvalImage } from "../app/mri/model";
import { tinyModel, tinyScan } from "./mri-tiny";

const tiny = tinyModel("relu", "relu", "sigmoid");

const IMAGES: EvalImage[] = [
  {
    file: "images/no-001.png",
    label: "no",
    source: "eval_dataset/no/1 no.jpeg",
  },
  {
    file: "images/yes-001.png",
    label: "yes",
    source: "eval_dataset/yes/Y1.jpg",
  },
];

/** Sends bytes in three chunks, as a slow network would. */
function chunked(bytes: Uint8Array): Response {
  const cuts = [0, 100, 400, bytes.length];
  return new Response(
    new ReadableStream({
      start(controller) {
        for (let i = 0; i < 3; i++) {
          controller.enqueue(bytes.slice(cuts[i], cuts[i + 1]));
        }
        controller.close();
      },
    }),
  );
}

/** Serves the tiny model the way the site serves the real one. */
async function serve(url: string): Promise<Response> {
  switch (url) {
    case "/models/mri/manifest.json":
      return Response.json(tiny.manifest);
    case "/models/mri/model.bin":
      return chunked(tiny.bin);
    case "/models/mri/images.json":
      return Response.json(IMAGES);
    default:
      return new Response("", { status: 404 });
  }
}

describe("loadModel", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("reports download progress from 0 to 1", async () => {
    vi.stubGlobal("fetch", serve);
    const seen: number[] = [];
    await loadModel((p) => seen.push(p));
    expect(seen).toHaveLength(3);
    expect(seen).toEqual([...seen].sort((a, b) => a - b));
    expect(seen.at(-1)).toBe(1);
  });

  it("builds the same model as the tensors it was given", async () => {
    vi.stubGlobal("fetch", serve);
    const loaded = await loadModel();
    const direct = new TumorCNN(tiny.manifest, tiny.tensors);
    const scan = tinyScan();
    expect(loaded.predict(scan)).toBe(direct.predict(scan));
  });

  it("fails clearly when a file is missing", async () => {
    vi.stubGlobal("fetch", async () => new Response("", { status: 404 }));
    await expect(loadModel()).rejects.toThrow("manifest.json: HTTP 404");
  });
});

describe("loadImages", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("returns the eval image list", async () => {
    vi.stubGlobal("fetch", serve);
    expect(await loadImages()).toEqual(IMAGES);
  });
});
