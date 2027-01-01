import { describe, expect, it } from "vitest";

import {
  abilityModifier,
  finalScores,
  POINT_BUY_BUDGET,
  pointBuySpent,
} from "../app/cc/abilities";
import {
  CHARACTER_TYPE_PRESETS,
  STEPS,
  type Character,
} from "../app/cc/character";
import { presetWeight, recommend } from "../app/cc/optimizer";
import { isComplete, isStepValid } from "../app/cc/progress";
import {
  keyAbility,
  playableIssues,
  pureRandom,
  randomPointBuy,
  strictRandom,
} from "../app/cc/random";
import { seedFromFiles, seeded } from "./cc-content";

const content = seedFromFiles();
const SEEDS = Array.from({ length: 300 }, (_, i) => i + 1);

/** The steps a character breaks, which reads better in a failure than `false`. */
const broken = (c: Character) =>
  STEPS.filter(({ id }) => !isStepValid(id, c)).map(({ id }) => id);

/** Everything but the fields that change on every call. */
const comparable = ({ id, createdAt, updatedAt, ...rest }: Character) => rest;

describe("pure random", () => {
  const characters = SEEDS.map((seed) => pureRandom(seeded(seed)));

  it("always builds a complete, legal character", () => {
    for (const c of characters) {
      expect(broken(c)).toEqual([]);
      expect(isComplete(c)).toBe(true);
    }
  });

  it("uses all three ability methods", () => {
    const methods = new Set(characters.map((c) => c.abilities.method));
    expect([...methods].sort()).toEqual(["pointbuy", "roll", "standard"]);
  });

  it("reaches every race, class and background", () => {
    const seen = (key: "raceId" | "classId" | "backgroundId") =>
      new Set(characters.map((c) => c[key])).size;
    expect(seen("raceId")).toBe(content.races.length);
    expect(seen("classId")).toBe(content.classes.length);
    expect(seen("backgroundId")).toBe(content.backgrounds.length);
  });

  it("only sets a preset on a point-buy character", () => {
    const withPreset = characters.filter((c) => c.characterTypePresetChoice);
    expect(withPreset.length).toBeGreaterThan(0);
    for (const c of withPreset) expect(c.abilities.method).toBe("pointbuy");
  });

  it("carries the background's feat", () => {
    for (const c of characters) {
      const bg = content.backgrounds.find((b) => b.id === c.backgroundId);
      expect(c.featIds).toEqual([bg?.featId]);
    }
  });

  it("can be unplayable", () => {
    const playable = (c: Character) =>
      CHARACTER_TYPE_PRESETS.some((p) => playableIssues(c, p).length === 0);
    expect(characters.some((c) => !playable(c))).toBe(true);
  });

  it("repeats for the same seed, with a fresh id each time", () => {
    const again = pureRandom(seeded(SEEDS[0]));
    expect(comparable(again)).toEqual(comparable(characters[0]));
    expect(again.id).not.toBe(characters[0].id);
  });
});

describe("random point buy", () => {
  it("stays in budget and in the 8 to 15 range", () => {
    const rng = seeded(42);
    for (let i = 0; i < 500; i++) {
      const base = randomPointBuy(rng);
      expect(pointBuySpent(base)).toBeLessThanOrEqual(POINT_BUY_BUDGET);
      for (const score of Object.values(base)) {
        expect(score).toBeGreaterThanOrEqual(8);
        expect(score).toBeLessThanOrEqual(15);
      }
    }
  });
});

describe.each(CHARACTER_TYPE_PRESETS)("strict random as a %s", (preset) => {
  const characters = SEEDS.slice(0, 150).map((seed) =>
    strictRandom(preset, seeded(seed)),
  );

  it("always builds a complete, legal character", () => {
    for (const c of characters) {
      expect(broken(c)).toEqual([]);
      expect(isComplete(c)).toBe(true);
    }
  });

  it("is always playable", () => {
    for (const c of characters) {
      expect({ name: c.name, issues: playableIssues(c, preset) }).toEqual({
        name: c.name,
        issues: [],
      });
    }
  });

  it("records the preset on a point-buy character", () => {
    for (const c of characters) {
      expect(c.characterTypePresetChoice).toBe(preset);
      expect(c.abilities.method).toBe("pointbuy");
    }
  });

  it("reaches every class with the role", () => {
    const classes = content.classes.filter((k) => k.roles.includes(preset));
    const seen = new Set(characters.map((c) => c.classId));
    expect(seen.size).toBe(classes.length);
  });
});

/** Every class that plays a preset, on every background that raises its key ability. */
const combos = CHARACTER_TYPE_PRESETS.flatMap((preset) =>
  content.classes
    .filter((cls) => cls.roles.includes(preset))
    .flatMap((cls) =>
      content.backgrounds
        .filter((bg) => bg.abilityOptions.includes(keyAbility(cls, preset)))
        .map((bg) => ({ preset, cls, bg })),
    ),
);

describe("the optimizer's spread for each role", () => {
  it("has a background for every class and role", () => {
    for (const preset of CHARACTER_TYPE_PRESETS) {
      for (const cls of content.classes.filter((k) =>
        k.roles.includes(preset),
      )) {
        expect(combos.some((c) => c.preset === preset && c.cls === cls)).toBe(
          true,
        );
      }
    }
  });

  it.each(
    combos.map((c) => ({
      ...c,
      name: `${c.preset} ${c.cls.name} ${c.bg.name}`,
    })),
  )("$name: key ability at 16+, CON positive", ({ preset, cls, bg }) => {
    const best = recommend(presetWeight(cls, preset), bg.abilityOptions);
    const totals = finalScores(best!.base, best!.bonuses);
    expect(totals[keyAbility(cls, preset)]).toBeGreaterThanOrEqual(16);
    expect(abilityModifier(totals.CON!)).toBeGreaterThanOrEqual(1);
  });
});

describe("playable issues", () => {
  const tank = strictRandom("Tank", seeded(3));

  it("flags a class without the role", () => {
    const caster = content.classes.find((k) => !k.roles.includes("Tank"))!;
    const issues = playableIssues({ ...tank, classId: caster.id }, "Tank");
    expect(issues.some((i) => i.includes("doesn’t play the Tank role"))).toBe(
      true,
    );
  });

  it("flags scores that aren't the optimizer's", () => {
    const base = { ...tank.abilities.base, STR: 8 };
    const issues = playableIssues(
      { ...tank, abilities: { ...tank.abilities, base } },
      "Tank",
    );
    expect(issues.some((i) => i.includes("best point-buy spread"))).toBe(true);
  });

  it("flags a method other than point buy", () => {
    const abilities = { ...tank.abilities, method: "standard" as const };
    expect(playableIssues({ ...tank, abilities }, "Tank")).toContain(
      "The scores aren’t the best point-buy spread for a Tank.",
    );
  });

  it("asks for a class and background first", () => {
    expect(playableIssues({ ...tank, classId: null }, "Tank")).toEqual([
      "Choose a class and a background.",
    ]);
  });
});
