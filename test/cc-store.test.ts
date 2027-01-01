import { describe, expect, it } from "vitest";

import { createDraft, type Character } from "../app/cc/character";
import {
  fromStored,
  readCharacters,
  removeCharacter,
  saveCharacter,
  STORAGE_KEY,
} from "../app/cc/store";

/** A Storage backed by a Map, standing in for the browser's localStorage. */
function memoryStorage(): Storage {
  const data = new Map<string, string>();
  return {
    get length() {
      return data.size;
    },
    clear: () => data.clear(),
    getItem: (key) => data.get(key) ?? null,
    key: (index) => [...data.keys()][index] ?? null,
    removeItem: (key) => void data.delete(key),
    setItem: (key, value) => void data.set(key, String(value)),
  };
}

const named = (name: string): Character => ({ ...createDraft(), name });

describe("character storage", () => {
  it("starts empty", () => {
    expect(readCharacters(memoryStorage())).toEqual([]);
  });

  it("saves characters as one JSON array under its key", () => {
    const storage = memoryStorage();
    const saved = saveCharacter(named("Ash"), storage);
    expect(JSON.parse(storage.getItem(STORAGE_KEY)!)).toEqual([saved]);
  });

  it("reads back exactly what it saved", () => {
    const storage = memoryStorage();
    const a = saveCharacter(named("Ash"), storage);
    const b = saveCharacter(named("Briar"), storage);
    expect(readCharacters(storage)).toEqual([a, b]);
  });

  it("keeps each character's random id", () => {
    const storage = memoryStorage();
    const draft = named("Ash");
    expect(saveCharacter(draft, storage).id).toBe(draft.id);
    expect(draft.id).toMatch(
      /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/,
    );
  });

  it("replaces a saved character in place and stamps the update time", () => {
    const storage = memoryStorage();
    const a = saveCharacter(named("Ash"), storage);
    saveCharacter(named("Briar"), storage);
    const later = new Date("2026-12-20T10:00:00.000Z");
    saveCharacter({ ...a, name: "Ash the Bold" }, storage, later);

    const [first, second] = readCharacters(storage);
    expect(first).toMatchObject({ id: a.id, name: "Ash the Bold" });
    expect(first.updatedAt).toBe(later.toISOString());
    expect(first.createdAt).toBe(a.createdAt);
    expect(second.name).toBe("Briar");
  });

  it("removes by id", () => {
    const storage = memoryStorage();
    const a = saveCharacter(named("Ash"), storage);
    const b = saveCharacter(named("Briar"), storage);
    removeCharacter(a.id, storage);
    expect(readCharacters(storage)).toEqual([b]);
  });

  it("treats unreadable storage as empty", () => {
    const storage = memoryStorage();
    storage.setItem(STORAGE_KEY, "{not json");
    expect(readCharacters(storage)).toEqual([]);
    storage.setItem(STORAGE_KEY, JSON.stringify({ id: "not a list" }));
    expect(readCharacters(storage)).toEqual([]);
  });

  it("skips entries that aren't characters", () => {
    const storage = memoryStorage();
    const a = named("Ash");
    storage.setItem(
      STORAGE_KEY,
      JSON.stringify([a, null, 3, { name: "no id" }]),
    );
    expect(readCharacters(storage).map((c) => c.id)).toEqual([a.id]);
  });
});

describe("fromStored", () => {
  it("fills in fields an older record lacks", () => {
    const filled = fromStored({
      id: "abc",
      name: "Old",
      abilities: { method: "standard" } as Character["abilities"],
    });
    expect(filled.id).toBe("abc");
    expect(filled.abilities).toEqual({
      method: "standard",
      base: {},
      rolled: [],
      originBonuses: {},
    });
    expect(filled.equipmentChoice).toEqual({ class: null, background: null });
    expect(filled.featIds).toEqual([]);
  });
});
