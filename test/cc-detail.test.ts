import { createElement } from "react";
import { describe, expect, it } from "vitest";

import { ContentDetail } from "../app/cc/content-detail";
import { KINDS, type Entry, type Kind } from "../app/cc/search";
import { seedFromFiles } from "./cc-content";
import { render, text } from "./render";

const content = seedFromFiles();

function entry(kind: Kind, id: string): Entry {
  const value = content[kind].find((v) => v.id === id);
  if (!value) throw new Error(`No ${kind} entry ${id}`);
  return { kind, value } as Entry;
}

const html = (kind: Kind, id: string) =>
  render(createElement(ContentDetail, { entry: entry(kind, id) }));
const shown = (kind: Kind, id: string) => text(html(kind, id));

describe("content detail", () => {
  it.each(KINDS)(
    "renders every entry in %s, with no Markdown left over",
    (kind) => {
      for (const { id } of content[kind]) {
        const page = shown(kind, id);
        expect(page.length, id).toBeGreaterThan(0);
        expect(page, id).not.toMatch(/[|*]/);
      }
    },
  );

  it("spells out a class's training and spellcasting", () => {
    const warden = shown("classes", "warden");
    expect(warden).toContain(
      "Armor Light, medium, and heavy armor and shields",
    );
    expect(warden).toContain("Weapons Simple weapons and martial weapons");
    expect(warden).toContain("Spellcasting None");
    expect(shown("classes", "duelist")).toContain(
      "Simple weapons and martial weapons with the Finesse or Light property",
    );
    const arcanist = shown("classes", "arcanist");
    expect(arcanist).toContain("Armor None");
    expect(arcanist).toContain(
      "Full caster (INT): 3 cantrips, 4 prepared, 2 slots at level 1",
    );
    expect(shown("classes", "outrider")).toContain(
      "Half caster (WIS): 2 prepared, 2 slots at level 1",
    );
    expect(shown("classes", "occultist")).toContain(
      "Pact caster (CHA): 2 cantrips, 2 prepared, 1 slot at level 1",
    );
    expect(shown("classes", "minstrel")).toContain("Skills Choose any 3");
  });

  it("shows a class's progression, features by level and fighting styles", () => {
    const out = html("classes", "warden");
    expect(out).toContain('aria-label="Warden progression"');
    expect(text(out)).toContain("1 +2 Fighting Style, Hold the Line, Rally");
    expect(text(out)).toContain("Extra Attack · Level 5");
    expect(text(out)).toContain("Fighting styles, from level 1 Bulwark");
    expect(shown("classes", "vanguard")).not.toContain("Fighting styles");
  });

  it("lists each starting equipment option", () => {
    expect(shown("classes", "warden")).toContain(
      "A Chain Mail, Longsword, Shield, 4 × Javelin, Traveler’s Pack, 4 GP",
    );
    expect(shown("backgrounds", "novice")).toContain("B 50 GP");
  });

  it("names a background's skills, feat and tool", () => {
    const novice = shown("backgrounds", "novice");
    expect(novice).toContain("Ability scores INT, WIS, and CHA");
    expect(novice).toContain("Skills Insight, Religion");
    expect(novice).toContain("Feat Initiate (Votary)");
    expect(shown("backgrounds", "soldier")).toContain(
      "Tool One gaming set of your choice",
    );
  });

  it("shows armor class, damage and properties for gear", () => {
    expect(shown("equipment", "padded-jerkin")).toContain(
      "Type Light armor Cost 5 GP Armor class 11 + DEX Stealth Disadvantage",
    );
    expect(shown("equipment", "hide-wrap")).toContain(
      "Armor class 12 + DEX (max 2)",
    );
    expect(shown("equipment", "chain-mail")).toContain(
      "Type Heavy armor Cost 75 GP Armor class 16 Stealth",
    );
    expect(shown("equipment", "shield")).toContain("Type Shield");
    expect(shown("equipment", "shield")).toContain("Armor class +2");
    expect(shown("equipment", "club")).toContain(
      "Type Simple weapon Cost 1 SP Damage 1d4 bludgeoning Properties Light",
    );
    expect(shown("equipment", "lute")).toContain("Type Musical instrument");
  });

  it("shows a spell's level, classes and attack", () => {
    const dart = shown("spells", "ember-dart");
    expect(dart).toContain("Level Cantrip School Evocation");
    expect(dart).toContain("Classes Arcanist, Occultist, Wildcaller");
    expect(dart).toContain("Attack Spell attack roll Damage 1d10 fire");
    expect(dart).not.toContain("Ritual");
    expect(shown("spells", "withering-word")).toContain(
      "Attack WIS saving throw Damage 1d6 psychic",
    );
    expect(shown("spells", "arcane-sight")).toContain("Level 1");
    expect(shown("spells", "arcane-sight")).toContain("Ritual Yes");
  });

  it("shows a monster's stat block", () => {
    const out = html("monsters", "cave-bat");
    expect(out).toContain('aria-label="Ability scores"');
    expect(out).toContain("<em>Melee Attack:</em>");
    const bat = text(out);
    const summary = content.monsters.find((m) => m.id === "cave-bat")!.summary;
    expect(bat.startsWith(`${summary} Creature Tiny Beast`)).toBe(true);
    expect(bat).toContain("Creature Tiny Beast Armor class 12");
    expect(bat).toContain("Languages None");
    expect(bat).toContain("Hit points 1 (1d4-1)");
    expect(bat).toContain("STR DEX CON INT WIS CHA 2 (−4) 15 (+2)");
    expect(bat).toContain("Challenge 0 (10 XP, proficiency +2)");
    const hydra = shown("monsters", "hydra");
    expect(hydra).toContain("(natural armor)");
    expect(hydra).toContain("Challenge 8 (3,900 XP, proficiency +3)");
  });

  it("leaves out a heading with nothing under it", () => {
    const plain = content.monsters.filter((m) => m.traits.length === 0);
    expect(plain.length).toBeGreaterThan(0);
    for (const monster of plain) {
      const headings = html("monsters", monster.id).match(/<h4[^>]*>[^<]*/g);
      expect(headings?.map((h) => h.replace(/<h4[^>]*>/, ""))).toEqual([
        "Actions",
      ]);
    }
  });

  it("gives a race's sizes with their heights", () => {
    expect(shown("races", "human")).toContain(
      "Size Medium (about 4–7 feet tall) or Small (about 2–4 feet tall) Speed 30 feet Darkvision None",
    );
  });

  it("lists a condition's effects", () => {
    const blinded = content.conditions.find((c) => c.id === "blinded")!;
    expect(html("conditions", "blinded").match(/<li>/g)).toHaveLength(
      blinded.effects.length,
    );
  });

  it("renders the tables inside an entry's text", () => {
    expect(html("magicItems", "potion-of-mending").match(/<tr>/g)).toHaveLength(
      5,
    );
    expect(shown("magicItems", "potion-of-mending")).toContain(
      "Type Potion Rarity Common Attunement Not required",
    );
  });

  it("shows every magic item's description", () => {
    for (const item of content.magicItems) {
      const first = item.desc
        .split("\n")[0]
        .replace(/^[-*]\s+/, "")
        .replace(/[*|]/g, " ")
        .trim();
      expect(shown("magicItems", item.id)).toContain(
        first.split(/\s+/).slice(0, 4).join(" "),
      );
    }
  });
});
