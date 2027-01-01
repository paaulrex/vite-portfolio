import { describe, expect, it } from "vitest";

import {
  countByKind,
  entryKey,
  fold,
  indexCatalog,
  KINDS,
  search,
  type Entry,
} from "../app/cc/search";
import { seedFromFiles } from "./cc-content";

const content = seedFromFiles();
const index = indexCatalog(content);
const TOTAL = KINDS.reduce((sum, kind) => sum + content[kind].length, 0);

const names = (entries: Entry[]) => entries.map((e) => e.value.name);
const find = (query: string) => names(search(index, query));

describe("fold", () => {
  it("lowercases, drops apostrophes and collapses spaces", () => {
    expect(fold("  Traveler’s   PACK ")).toBe("travelers pack");
    expect(fold("Traveler's Pack")).toBe("travelers pack");
  });
});

describe("search index", () => {
  it("covers every list in the catalog", () => {
    expect([...KINDS].sort()).toEqual(Object.keys(content).sort());
    expect(index).toHaveLength(TOTAL);
  });

  it("gives every entry its own key", () => {
    expect(new Set(index.map((item) => entryKey(item.entry))).size).toBe(TOTAL);
  });
});

describe("search", () => {
  it("matches everything for an empty query, grouped by kind and sorted by name", () => {
    const all = search(index, "   ");
    expect(all.map((e) => e.kind)).toEqual(
      KINDS.flatMap((kind) => content[kind].map(() => kind)),
    );
    for (const kind of KINDS) {
      const listed = names(all.filter((e) => e.kind === kind));
      expect(listed).toEqual([...listed].sort((a, b) => a.localeCompare(b)));
    }
  });

  it("ranks the whole name, then its start, then a later word's start", () => {
    expect(find("shield").slice(0, 2)).toEqual([
      "Shield",
      "Shield of the Unbroken Line",
    ]);
    expect(find("chain").slice(0, 2)).toEqual(["Chain Mail", "Chain Shirt"]);
    expect(find("dart")[0]).toBe("Ember Dart");
    expect(find("mail chain")[0]).toBe("Chain Mail");
  });

  it("puts every match in a name ahead of matches only in the text", () => {
    for (const query of ["sword", "fire", "ember", "bolt"]) {
      const hits = find(query);
      const inName = hits.filter((name) => fold(name).includes(query));
      expect(hits.slice(0, inName.length), query).toEqual(inName);
    }
  });

  it("ignores case, extra spaces and apostrophes", () => {
    expect(find("  TRAVELERS   pack ")[0]).toBe("Traveler’s Pack");
    expect(find("traveler's pack")[0]).toBe("Traveler’s Pack");
  });

  it("needs every word, found anywhere in the entry", () => {
    expect(find("bat blindsight")).toEqual(["Cave Bat"]);
    expect(find("bat zzz")).toEqual([]);
  });

  it("finds a class's spells by the class name", () => {
    const found = new Set(search(index, "votary").map(entryKey));
    const spells = content.spells.filter((s) => s.classIds.includes("votary"));
    expect(spells.length).toBeGreaterThan(0);
    for (const spell of spells) {
      expect(found.has(`spells:${spell.id}`), spell.name).toBe(true);
    }
  });
});

describe("countByKind", () => {
  it("counts each kind, adding up to the matches", () => {
    const hits = search(index, "fire");
    const counts = countByKind(hits);
    for (const kind of KINDS) {
      expect(counts[kind]).toBe(hits.filter((e) => e.kind === kind).length);
    }
    expect(Object.values(counts).reduce((a, b) => a + b, 0)).toBe(hits.length);
  });

  it("matches the catalog for an empty query", () => {
    expect(countByKind(search(index, ""))).toEqual(
      Object.fromEntries(KINDS.map((kind) => [kind, content[kind].length])),
    );
  });
});
