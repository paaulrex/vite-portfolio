import { readFileSync } from "node:fs";

import { describe, expect, it } from "vitest";

import { CONTENT_FILES, loadCatalog } from "../app/cc/load";

const PUBLIC = new URL("../public/", import.meta.url);

/** Serves files from public/ the way the dev server and Amplify do, and records the URLs. */
function servePublic(requested: string[] = []) {
  return async (url: string) => {
    requested.push(url);
    return new Response(readFileSync(new URL(`.${url}`, PUBLIC)));
  };
}

describe("loadCatalog", () => {
  it("fetches each content file once from /cc/", async () => {
    const requested: string[] = [];
    await loadCatalog(servePublic(requested));
    expect(requested.sort()).toEqual(
      Object.values(CONTENT_FILES)
        .map((file) => `/cc/${file}`)
        .sort(),
    );
  });

  it("returns the normalized catalog", async () => {
    const content = await loadCatalog(servePublic());
    expect(content.classes.length).toBeGreaterThan(0);
    expect(content.classes[0].progression.rows.length).toBeGreaterThan(0);
    expect(content.magicItems.length).toBeGreaterThan(0);
  });

  it("names the file that failed", async () => {
    const serve = servePublic();
    const missingSpells = async (url: string) =>
      url.endsWith("spells.json")
        ? new Response("", { status: 404 })
        : serve(url);
    await expect(loadCatalog(missingSpells)).rejects.toThrow(
      "Could not load spells.json (404).",
    );
  });
});
