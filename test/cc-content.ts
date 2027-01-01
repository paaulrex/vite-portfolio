/** The character creator's content, read straight from public/cc the way the page fetches it. */
import { readFileSync } from "node:fs";

import { seedCatalog, type Catalog } from "../app/cc/catalog";
import { CONTENT_FILES } from "../app/cc/load";
import { normalize, type RawContent } from "../app/cc/normalize";

const DIR = new URL("../public/cc/", import.meta.url);

/** One content file as parsed JSON. */
export const readContent = (file: string): any[] =>
  JSON.parse(readFileSync(new URL(file, DIR), "utf8"));

export const rawContent = (): RawContent =>
  Object.fromEntries(
    Object.entries(CONTENT_FILES).map(([key, file]) => [
      key,
      readContent(file),
    ]),
  ) as RawContent;

/** Normalizes every file and seeds the catalog the rules read from. */
export function seedFromFiles(): Catalog {
  const content = normalize(rawContent());
  seedCatalog(content);
  return content;
}

/** A small seeded generator (mulberry32), so random characters repeat run to run. */
export function seeded(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
