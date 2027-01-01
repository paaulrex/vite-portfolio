import type { Catalog } from "./catalog";

export type Kind = keyof Catalog;

export type Entry = {
  [K in Kind]: { kind: K; value: Catalog[K][number] };
}[Kind];

export const KIND_NAMES: Record<Kind, { many: string; one: string }> = {
  races: { many: "Races", one: "Race" },
  classes: { many: "Classes", one: "Class" },
  backgrounds: { many: "Backgrounds", one: "Background" },
  skills: { many: "Skills", one: "Skill" },
  spells: { many: "Spells", one: "Spell" },
  equipment: { many: "Equipment", one: "Equipment" },
  feats: { many: "Feats", one: "Feat" },
  monsters: { many: "Monsters", one: "Monster" },
  magicItems: { many: "Magic items", one: "Magic item" },
  conditions: { many: "Conditions", one: "Condition" },
};

export const KINDS = Object.keys(KIND_NAMES) as Kind[];

export const entryKey = (entry: Entry) => `${entry.kind}:${entry.value.id}`;

export const fold = (text: string) =>
  text.toLowerCase().replace(/['’]/g, "").replace(/\s+/g, " ").trim();

function strings(value: unknown): string[] {
  if (typeof value === "string") return [value];
  if (Array.isArray(value)) return value.flatMap(strings);
  if (typeof value === "object" && value !== null) {
    return Object.values(value).flatMap(strings);
  }
  return [];
}

export type Indexed = { entry: Entry; name: string; text: string };

export function indexCatalog(catalog: Catalog): Indexed[] {
  return KINDS.flatMap((kind) =>
    [...catalog[kind]]
      .sort((a, b) => a.name.localeCompare(b.name))
      .map((value) => ({
        entry: { kind, value } as Entry,
        name: fold(value.name),
        text: fold(strings(value).join(" ")),
      })),
  );
}

function rank(item: Indexed, query: string, words: string[]): number | null {
  if (!words.every((word) => item.text.includes(word))) return null;
  if (item.name === query) return 0;
  if (item.name.startsWith(query)) return 1;
  if (item.name.includes(` ${query}`)) return 2;
  if (words.every((word) => item.name.includes(word))) return 3;
  return 4;
}

export function search(index: Indexed[], query: string): Entry[] {
  const folded = fold(query);
  const words = folded.split(" ").filter(Boolean);
  return index
    .flatMap((item) => {
      const score = rank(item, folded, words);
      return score === null ? [] : [{ entry: item.entry, score }];
    })
    .sort((a, b) => a.score - b.score)
    .map((hit) => hit.entry);
}

export function countByKind(entries: Entry[]): Record<Kind, number> {
  const counts = Object.fromEntries(KINDS.map((kind) => [kind, 0]));
  for (const entry of entries) counts[entry.kind] += 1;
  return counts as Record<Kind, number>;
}
