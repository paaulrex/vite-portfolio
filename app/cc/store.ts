/** Saved characters live in the browser's localStorage as one JSON array, standing in
 * for the original app's database. */
import { useSyncExternalStore } from "react";
import { createDraft, type Character } from "./character";

export const STORAGE_KEY = "cc.characters";

const NONE: Character[] = [];
const listeners = new Set<() => void>();

/** Fills in anything a record saved by an older build lacks, the way the original
 * app read records back from its API. */
export function fromStored(raw: Partial<Character>): Character {
  const draft = createDraft();
  return {
    ...draft,
    ...raw,
    abilities: { ...draft.abilities, ...raw.abilities },
    equipmentChoice: { ...draft.equipmentChoice, ...raw.equipmentChoice },
  };
}

const isRecord = (value: unknown): value is Partial<Character> =>
  typeof value === "object" &&
  value !== null &&
  typeof (value as { id?: unknown }).id === "string";

/** Every saved character, oldest first. Anything unreadable counts as nothing saved. */
export function readCharacters(storage: Storage = localStorage): Character[] {
  try {
    const parsed: unknown = JSON.parse(storage.getItem(STORAGE_KEY) ?? "[]");
    return Array.isArray(parsed) ? parsed.filter(isRecord).map(fromStored) : [];
  } catch {
    return [];
  }
}

function write(storage: Storage, characters: Character[]): void {
  storage.setItem(STORAGE_KEY, JSON.stringify(characters));
  listeners.forEach((listener) => listener());
}

/** Adds the character, or replaces the saved one with the same id in place. */
export function saveCharacter(
  character: Character,
  storage: Storage = localStorage,
  now: Date = new Date(),
): Character {
  const saved = { ...character, updatedAt: now.toISOString() };
  const list = readCharacters(storage);
  const exists = list.some((c) => c.id === saved.id);
  write(
    storage,
    exists
      ? list.map((c) => (c.id === saved.id ? saved : c))
      : [...list, saved],
  );
  return saved;
}

export function removeCharacter(
  id: string,
  storage: Storage = localStorage,
): void {
  write(
    storage,
    readCharacters(storage).filter((c) => c.id !== id),
  );
}

/** useSyncExternalStorage needs the same array back until the stored JSON changes. */
let cached: { raw: string | null; characters: Character[] } = {
  raw: null,
  characters: NONE,
};

function snapshot(): Character[] {
  const raw = localStorage.getItem(STORAGE_KEY);
  if (raw !== cached.raw) cached = { raw, characters: readCharacters() };
  return cached.characters;
}

/** Saves from thsi tab notify directly; the storage event covers other tabs. */
function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  window.addEventListener("storage", listener);
  return () => {
    listeners.delete(listener);
    window.removeEventListener("storage", listener);
  };
}

/** The saved characters, kepy in step across components and tabs. Emply while
 * prerendering, since there is no localStorage on the server. */
export function useCharacters() {
  const characters = useSyncExternalStore(subscribe, snapshot, () => NONE);
  return {
    characters,
    save: (character: Character) => saveCharacter(character),
    remove: (id: string) => removeCharacter(id),
  };
}
