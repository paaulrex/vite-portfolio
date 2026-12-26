import { createElement } from "react";
import { describe, expect, it } from "vitest";

import { getBg, getClass, getRace, getSpell } from "../app/cc/catalog";
import {
  CHARACTER_TYPE_PRESETS,
  createDraft,
  type Character,
} from "../app/cc/character";
import { PRESETS } from "../app/cc/presets";
import { setClass, setName, setRace } from "../app/cc/progress";
import { playableIssues, pureRandom, strictRandom } from "../app/cc/random";
import {
  CharacterCard,
  lineage,
  SavedCharacters,
} from "../app/cc/saved-characters";
import { seedFromFiles, seeded } from "./cc-content";
import { render, text } from "./render";

seedFromFiles();

const noop = () => {};
const card = (character: Character) =>
  render(
    createElement(CharacterCard, {
      character,
      onEdit: noop,
      onDuplicate: noop,
      onDelete: noop,
    }),
  );

/** The text React put inside the <pre>, entities decoded and whitespace kept. */
function storedJson(html: string): string {
  const inner = html.match(/<pre[^>]*>([\s\S]*?)<\/pre>/)![1];
  return inner
    .replace(/&quot;/g, '"')
    .replace(/&#x27;/g, "'")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&amp;/g, "&");
}

/** The first seed whose pure random character passes `test`. */
function pureWhere(test: (c: Character) => boolean): Character {
  for (let seed = 1; seed < 500; seed++) {
    const c = pureRandom(seeded(seed));
    if (test(c)) return c;
  }
  throw new Error("No seed gave such a character");
}

describe("saved characters panel", () => {
  // Rendered on the server there is no localStorage, so the list is empty.
  it("starts with both random modes and nothing saved", () => {
    const html = render(createElement(SavedCharacters, { onEdit: noop }));
    const shown = text(html);
    expect(shown).toContain("Pure random");
    expect(shown).toContain("Strict random");
    expect(shown).toContain("Nothing saved yet.");
    expect(html).toContain('role="status"');
  });

  it("offers every role, with Tank picked and described", () => {
    const html = render(createElement(SavedCharacters, { onEdit: noop }));
    const options = [...html.matchAll(/<option[^>]*>([^<]*)<\/option>/g)];
    expect(options.map(([, name]) => name)).toEqual([
      ...CHARACTER_TYPE_PRESETS,
    ]);
    expect(html).toMatch(/<option[^>]*selected=""[^>]*>Tank</);
    expect(text(html)).toContain(PRESETS.Tank.blurb);
  });
});

describe("character card", () => {
  const tank = strictRandom("Tank", seeded(1));

  it("shows the exact JSON it was drawn from", () => {
    for (const c of [tank, pureRandom(seeded(2)), createDraft()]) {
      expect(storedJson(card(c))).toBe(JSON.stringify(c, null, 2));
    }
  });

  it("names a finished character's race, class and background", () => {
    const shown = text(card(tank));
    const race = getRace(tank.raceId)!.name;
    const cls = getClass(tank.classId)!.name;
    const bg = getBg(tank.backgroundId)!.name;
    expect(lineage(tank)).toBe(`Level 1 · ${race} ${cls} · ${bg} background`);
    expect(shown).toContain(`Complete ${tank.name} ${lineage(tank)}`);
  });

  it("works its numbers out from the JSON", () => {
    const shown = text(card(tank));
    expect(shown).toMatch(/Hit points \d+ Armor class \d+ Speed \d+ ft/);
    expect(shown).toMatch(/Initiative [+−]\d/);
    expect(shown).toMatch(
      /STR \d+ [+−]\d DEX \d+ [+−]\d CON \d+ [+−]\d INT \d+ [+−]\d WIS \d+ [+−]\d CHA \d+ [+−]\d/,
    );
    expect(shown).toMatch(/Purse \d+ GP/);
  });

  it("lists a caster's spells by name, and no spells for a non-caster", () => {
    const caster = strictRandom("Caster", seeded(3));
    const names = caster.spellIds.map((id) => getSpell(id)!.name);
    expect(names.length).toBeGreaterThan(0);
    expect(text(card(caster))).toContain(`Spells ${names.join(", ")}`);

    const fighter = pureWhere((c) => c.spellIds.length === 0);
    expect(text(card(fighter))).not.toContain("Spells");
  });

  it("confirms that a strict character plays its role", () => {
    for (const preset of CHARACTER_TYPE_PRESETS) {
      for (const seed of [1, 2, 3]) {
        const shown = text(card(strictRandom(preset, seeded(seed))));
        expect(shown).toContain(`Plays the ${preset} role`);
        expect(shown).not.toContain("but:");
      }
    }
  });

  it("lists why a pure random character misses the role it was given", () => {
    const c = pureWhere(
      (c) =>
        c.characterTypePresetChoice !== null &&
        playableIssues(c, c.characterTypePresetChoice).length > 1,
    );
    const preset = c.characterTypePresetChoice!;
    const html = card(c);
    expect(text(html)).toContain(`Built for the ${preset} role, but:`);

    // One issue to a bullet, in order.
    const list = html.match(/but:<\/p><ul>([\s\S]*?)<\/ul>/)![1];
    const bullets = [...list.matchAll(/<li>([\s\S]*?)<\/li>/g)].map(
      ([, inner]) => text(inner),
    );
    expect(bullets).toEqual(playableIssues(c, preset));
    expect(bullets.length).toBeGreaterThan(1);
  });

  it("says nothing about roles when none was picked", () => {
    const c = pureWhere((c) => c.characterTypePresetChoice === null);
    const shown = text(card(c));
    expect(shown).not.toMatch(/\brole\b/);
  });

  it("shows how far an unfinished character got", () => {
    const draft = createDraft();
    const blank = text(card(draft));
    expect(blank).toContain("Next: Name Unnamed character Level 1 Hit points");
    expect(blank).toContain("Hit points — Armor class — Speed — Initiative —");
    expect(blank).toContain("Skills None yet Purse 0 GP");

    const named = setClass(setRace(setName(draft, "Ash"), "human"), "warden");
    expect(text(card(named))).toContain(
      "Next: Name Ash Level 1 · Human Warden Hit points",
    );
  });

  it("doesn't check the role of an unfinished character", () => {
    const unfinished = { ...tank, completedSteps: [] };
    expect(text(card(unfinished))).not.toMatch(/\brole\b/);
  });

  it("starts with Edit, Duplicate, and Delete, not the confirmation", () => {
    const shown = text(card(tank));
    expect(shown).toContain("Edit Duplicate Delete");
    expect(shown).not.toContain("Delete for good");
  });

  it("labels the JSON for screen readers and lets the keyboard scroll it", () => {
    const pre = card(tank).match(/<pre[^>]*>/)![0];
    expect(pre).toContain('tabindex="0"');
    expect(pre).toContain('role="region"');
    expect(pre).toContain(`aria-label="${tank.name} as stored JSON"`);
  });
});
