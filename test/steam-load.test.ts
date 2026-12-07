import { readFileSync } from "node:fs";

import { afterEach, describe, expect, it, vi } from "vitest";

import { judge, loadModels } from "../app/steam/models";

const DIR = new URL("../public/models/steam/", import.meta.url);

/** Serves public/models/steam the way the site does, at /models/steam/. */
const serveFiles = async (url: string) =>
  new Response(
    new Uint8Array(
      readFileSync(new URL(url.replace("/models/steam/", ""), DIR)),
    ),
  );

describe("loadModels", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("reports download progress from 0 to 1", async () => {
    vi.stubGlobal("fetch", serveFiles);
    const seen: number[] = [];
    await loadModels((p) => seen.push(p));
    expect(seen.length).toBeGreaterThan(1);
    expect(seen).toEqual([...seen].sort((a, b) => a - b));
    expect(seen.at(-1)).toBe(1);
  });

  it("builds models that work", async () => {
    vi.stubGlobal("fetch", serveFiles);
    const models = await loadModels();
    expect(judge(models, "The best game ever").scores.bilstm).toBeGreaterThan(
      0.9,
    );
  });

  it("fails clearly when a file is missing", async () => {
    vi.stubGlobal("fetch", async () => new Response("", { status: 404 }));
    await expect(loadModels()).rejects.toThrow("manifest.json: HTTP 404");
  });
});
