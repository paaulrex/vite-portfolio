import { describe, expect, it } from "vitest";

import { ABILITIES } from "../app/cc/abilities";
import { spellBudget, spellOptions } from "../app/cc/catalog";
import { CHARACTER_TYPE_PRESETS } from "../app/cc/character";
import { CONTENT_FILES } from "../app/cc/load";
import { readContent, seedFromFiles } from "./cc-content";

const races = readContent("races.json");
const classes = readContent("classes.json");
const backgrounds = readContent("backgrounds.json");
const skills = readContent("skills.json");
const spells = readContent("spells.json");
const equipment = readContent("equipment.json");
const feats = readContent("feats.json");
const monsters = readContent("monsters.json");
const magicItems = readContent("magic-items.json");
const conditions = readContent("conditions.json");

const ids = (list: { id: string }[]) => list.map((entry) => entry.id);
const skillIds = ids(skills);
const itemIds = ids(equipment);

/** Every string anywhere in a value, however deeply nested. */
function strings(value: unknown): string[] {
  if (typeof value === "string") return [value];
  if (Array.isArray(value)) return value.flatMap(strings);
  if (value && typeof value === "object")
    return Object.values(value).flatMap(strings);
  return [];
}

describe.each(Object.values(CONTENT_FILES))("%s", (file) => {
  const list = readContent(file);

  it("is a non-empty list with unique, kebab-case ids and unique names", () => {
    expect(list.length).toBeGreaterThan(0);
    expect(new Set(ids(list)).size).toBe(list.length);
    expect(new Set(list.map((e: { name: string }) => e.name)).size).toBe(
      list.length,
    );
    for (const id of ids(list)) expect(id).toMatch(/^[a-z0-9]+(-[a-z0-9]+)*$/);
  });

  it("uses curly apostrophes in its text", () => {
    expect(strings(list).filter((s) => s.includes("'"))).toEqual([]);
  });

  it("writes every pipe table with a header, a divider and even rows", () => {
    for (const block of strings(list).flatMap((s) => s.split(/\n\s*\n/))) {
      const lines = block.split("\n");
      if (!lines[0].trim().startsWith("|")) continue;
      const width = (line: string) =>
        line
          .trim()
          .replace(/^\||\|$/g, "")
          .split("|").length;
      expect(lines[1]).toMatch(/^\|( *-+ *\|)+$/);
      for (const line of lines) expect(width(line)).toBe(width(lines[0]));
    }
  });
});

/** Names coined by the big tabletop game or its settings, which this original content avoids.
 * Generic words that game also uses, like elf, longsword or Stealth, are fine. */
const COINED = [
  "dungeons & dragons",
  "d&d",
  "tiefling",
  "dragonborn",
  "aasimar",
  "genasi",
  "goliath",
  "tabaxi",
  "halfling",
  "hobbit",
  "kobold",
  "bugbear",
  "hobgoblin",
  "owlbear",
  "beholder",
  "mind flayer",
  "illithid",
  "githyanki",
  "yuan-ti",
  "drow",
  "underdark",
  "eldritch",
  "magic missile",
  "fireball",
  "cure wounds",
  "healing word",
  "mage hand",
  "prestidigitation",
  "thaumaturgy",
  "druidcraft",
  "bardic",
  "wild shape",
  "sneak attack",
  "smite",
  "lay on hands",
  "action surge",
  "second wind",
  "rage",
  "barbarian",
  "bard",
  "cleric",
  "druid",
  "fighter",
  "monk",
  "paladin",
  "ranger",
  "rogue",
  "sorcerer",
  "warlock",
  "wizard",
  "infernal",
  "draconic",
  "sylvan",
  "thieves",
  "bag of holding",
  "vorpal",
  "faerûn",
  "forgotten realms",
];

it("avoids names coined by other tabletop games", () => {
  const text = Object.values(CONTENT_FILES).flatMap((file) =>
    strings(readContent(file)),
  );
  const found = COINED.filter((term) => {
    const pattern = new RegExp(
      `(^|[^a-z])${term.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}([^a-z]|$)`,
      "i",
    );
    return text.some((s) => pattern.test(s));
  });
  expect(found).toEqual([]);
});

describe("skills", () => {
  it("are the eighteen, each tied to a real ability", () => {
    expect(skills).toHaveLength(18);
    for (const skill of skills) expect(ABILITIES).toContain(skill.ability);
  });
});

describe("races", () => {
  it("have a size, a speed and traits", () => {
    for (const race of races) {
      expect(race.sizes.length).toBeGreaterThan(0);
      for (const size of race.sizes) {
        expect(["Small", "Medium"]).toContain(size);
        expect(race.heightHints[size]).toBeTruthy();
      }
      expect(race.speed).toBeGreaterThan(0);
      expect(race.traits.length).toBeGreaterThan(0);
    }
  });
});

describe("classes", () => {
  const casterIds = ids(
    classes.filter((k: { spellcasting: unknown }) => k.spellcasting),
  );

  it("have valid abilities, roles and skill pools", () => {
    for (const cls of classes) {
      for (const ab of [...cls.primaryAbilities, ...cls.savingThrows])
        expect(ABILITIES).toContain(ab);
      expect(cls.roles.length).toBeGreaterThan(0);
      for (const role of cls.roles)
        expect(CHARACTER_TYPE_PRESETS).toContain(role);
      const pool =
        cls.skillChoices.from === "any" ? skillIds : cls.skillChoices.from;
      for (const id of pool) expect(skillIds).toContain(id);
      expect(pool.length).toBeGreaterThanOrEqual(cls.skillChoices.count + 2);
    }
  });

  it("give every preset at least two classes", () => {
    for (const preset of CHARACTER_TYPE_PRESETS) {
      expect(
        classes.filter((k: { roles: string[] }) => k.roles.includes(preset))
          .length,
      ).toBeGreaterThanOrEqual(2);
    }
  });

  it("list fighting styles when they choose one at level 1", () => {
    for (const cls of classes.filter(
      (k: { fightingStyleAt: number }) => k.fightingStyleAt === 1,
    )) {
      expect(cls.fightingStyles.length).toBeGreaterThan(1);
    }
  });

  it("have features from level 1 to 5", () => {
    for (const cls of classes) {
      const levels = new Set(
        cls.features.map((f: { level: number }) => f.level),
      );
      expect([...levels].sort()).toEqual([1, 2, 3, 4, 5]);
    }
  });

  it("cast with a real ability, and only when the list has spells", () => {
    for (const cls of classes.filter(
      (k: { spellcasting: unknown }) => k.spellcasting,
    )) {
      expect(ABILITIES).toContain(cls.spellcasting.ability);
      expect(["FULL", "HALF", "PACT"]).toContain(cls.spellcasting.type);
      expect(
        spells.some((s: { classIds: string[] }) => s.classIds.includes(cls.id)),
      ).toBe(true);
    }
  });

  it("only give spells to casters", () => {
    for (const spell of spells) {
      for (const id of spell.classIds) expect(casterIds).toContain(id);
    }
  });

  it("offer starting gear that exists", () => {
    for (const cls of classes) {
      expect(cls.startingEquipment.length).toBeGreaterThan(1);
      for (const option of cls.startingEquipment) {
        for (const grant of option.grants)
          expect(itemIds).toContain(grant.itemId);
      }
    }
  });
});

describe("backgrounds", () => {
  it("offer three abilities, two skills, an origin feat, a tool and gear", () => {
    for (const bg of backgrounds) {
      expect(new Set(bg.abilityOptions).size).toBe(3);
      for (const ab of bg.abilityOptions) expect(ABILITIES).toContain(ab);
      expect(bg.skillIds).toHaveLength(2);
      for (const id of bg.skillIds) expect(skillIds).toContain(id);
      expect(
        feats.find((f: { id: string }) => f.id === bg.featId)?.category,
      ).toBe("origin");
      if ("choose" in bg.tool) {
        expect(
          equipment.some(
            (eq: { group?: string }) => eq.group === bg.tool.choose,
          ),
        ).toBe(true);
      } else {
        expect(itemIds).toContain(bg.tool.itemId);
      }
      expect(bg.startingEquipment.length).toBeGreaterThan(0);
      for (const option of bg.startingEquipment) {
        for (const grant of option.grants)
          expect(itemIds).toContain(grant.itemId);
      }
    }
  });

  it("raise every primary ability somewhere", () => {
    for (const cls of classes) {
      for (const ab of cls.primaryAbilities) {
        expect(
          backgrounds.some((bg: { abilityOptions: string[] }) =>
            bg.abilityOptions.includes(ab),
          ),
        ).toBe(true);
      }
    }
  });
});

describe("spells", () => {
  it("are cantrips or level 1, with known tags", () => {
    for (const spell of spells) {
      expect([0, 1]).toContain(spell.level);
      expect(spell.tags.length).toBeGreaterThan(0);
      for (const tag of spell.tags)
        expect(["damage", "defense", "healing", "utility"]).toContain(tag);
      if (spell.attack?.save) expect(ABILITIES).toContain(spell.attack.save);
    }
  });

  it("fill every class and background's spell budget", () => {
    const content = seedFromFiles();
    for (const cls of content.classes) {
      for (const bg of content.backgrounds) {
        const options = spellOptions(cls, bg);
        const budget = spellBudget(cls, bg);
        expect(
          options.filter((s) => s.level === 0).length,
        ).toBeGreaterThanOrEqual(budget.cantrips);
        expect(
          options.filter((s) => s.level === 1).length,
        ).toBeGreaterThanOrEqual(budget.prepared);
      }
    }
  });
});

describe("feats", () => {
  it("open only real caster lists", () => {
    const casterIds = ids(
      classes.filter((k: { spellcasting: unknown }) => k.spellcasting),
    );
    for (const feat of feats) {
      expect(["origin", "general"]).toContain(feat.category);
      if (feat.spellList !== null) expect(casterIds).toContain(feat.spellList);
    }
  });
});

describe("equipment", () => {
  it("prices in whole copper and describes weapons and armor fully", () => {
    for (const item of equipment) {
      expect(Number.isInteger(item.costCp)).toBe(true);
      expect(["weapon", "armor", "gear"]).toContain(item.category);
      if (item.category === "weapon")
        expect(item.weapon.damage).toMatch(/^\d+d\d+$/);
      if (item.category === "armor") {
        expect(["light", "medium", "heavy", "shield"]).toContain(
          item.armor.kind,
        );
      }
    }
  });
});

describe("monsters", () => {
  it("have hit points equal to the average of their hit dice", () => {
    for (const monster of monsters) {
      const [, count, sides, sign, bonus] = monster.hitDice.match(
        /^(\d+)d(\d+)(?:([+-])(\d+))?$/,
      )!;
      const average = Math.floor((Number(count) * (Number(sides) + 1)) / 2);
      const modifier = (sign === "-" ? -1 : 1) * Number(bonus ?? 0);
      expect({ id: monster.id, hp: monster.hp }).toEqual({
        id: monster.id,
        hp: average + modifier,
      });
    }
  });

  it("have six ability scores from 1 to 30 and at least one action", () => {
    for (const monster of monsters) {
      expect(Object.keys(monster.abilities).sort()).toEqual(
        [...ABILITIES].sort(),
      );
      for (const score of Object.values(monster.abilities) as number[]) {
        expect(score).toBeGreaterThanOrEqual(1);
        expect(score).toBeLessThanOrEqual(30);
      }
      expect(["Tiny", "Small", "Medium", "Large", "Huge"]).toContain(
        monster.size,
      );
      expect(monster.actions.length).toBeGreaterThan(0);
    }
  });
});

describe("magic items and conditions", () => {
  it("give each magic item a known rarity", () => {
    for (const item of magicItems) {
      expect(["Common", "Uncommon", "Rare", "Very Rare"]).toContain(
        item.rarity,
      );
      expect(typeof item.attunement).toBe("boolean");
    }
  });

  it("list what each condition does", () => {
    for (const condition of conditions)
      expect(condition.effects.length).toBeGreaterThan(0);
  });
});
