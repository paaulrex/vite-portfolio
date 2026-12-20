/** Ported from the original app's optimizer tests, with this build's classes and backgrounds. */
import { describe, expect, it } from "vitest";

import {
  ABILITIES,
  abilityModifier,
  originSpreadValid,
  POINT_BUY_BUDGET,
  POINT_BUY_COST,
  pointBuySpent,
} from "../app/cc/abilities";
import type { Ability, AbilityScores } from "../app/cc/character";
import {
  adviceWeights,
  bonusPlacements,
  cheaperScore,
  classWeights,
  presetOptions,
  presetWeight,
  recommend,
  worthBuying,
  type Weights,
} from "../app/cc/optimizer";
import { readContent } from "./cc-content";

type Traits = { primaryAbilities: Ability[]; savingThrows: Ability[] };
const CLASSES: Record<string, Traits & { spellcasting: unknown }> =
  Object.fromEntries(readContent("classes.json").map((cls) => [cls.id, cls]));
const BACKGROUNDS: Record<string, Ability[]> = Object.fromEntries(
  readContent("backgrounds.json").map((bg) => [bg.id, bg.abilityOptions]),
);

/** Four backgrounds with four different ability sets, the same four the original tests used. */
const SAMPLED = ["novice", "cutpurse", "scholar", "soldier"];

/**
 * The true optimum, found the slow way: every combination of 8 to 15 across the six abilities,
 * under every bonus placement the rules accept. Shares nothing with the optimizer but the cost
 * table. Returns the best value and the fewest points any spread reaching it spends.
 */
function bruteForce(weights: Weights, options: readonly Ability[]) {
  const placements: Partial<AbilityScores>[] = [];
  for (const a of [0, 1, 2]) {
    for (const b of [0, 1, 2]) {
      for (const c of [0, 1, 2]) {
        const bonuses = { [options[0]]: a, [options[1]]: b, [options[2]]: c };
        if (originSpreadValid(bonuses)) placements.push(bonuses);
      }
    }
  }

  let best = { value: -Infinity, spent: Infinity };
  for (const bonuses of placements) {
    const visit = (i: number, spent: number, value: number) => {
      if (spent > POINT_BUY_BUDGET) return;
      if (i === ABILITIES.length) {
        if (
          value > best.value ||
          (value === best.value && spent < best.spent)
        ) {
          best = { value, spent };
        }
        return;
      }
      const ability = ABILITIES[i];
      for (let score = 8; score <= 15; score++) {
        const bonus = bonuses[ability] ?? 0;
        const gain = weights[ability] * abilityModifier(score + bonus);
        visit(i + 1, spent + POINT_BUY_COST[score], value + gain);
      }
    };
    visit(0, 0, 0);
  }
  return best;
}

/** The weighted total a spread earns, worked out from the spread itself. */
const valueOf = (
  weights: Weights,
  base: AbilityScores,
  bonuses: Partial<AbilityScores>,
) =>
  ABILITIES.reduce(
    (sum, ab) =>
      sum + weights[ab] * abilityModifier(base[ab] + (bonuses[ab] ?? 0)),
    0,
  );

/** Each distinct weighting and background pair once, since equal inputs give equal answers. */
const distinct = <T extends { weights: Weights; options: Ability[] }>(
  cases: T[],
) =>
  cases.filter(
    (c, i) =>
      cases.findIndex(
        (d) =>
          JSON.stringify([d.weights, d.options]) ===
          JSON.stringify([c.weights, c.options]),
      ) === i,
  );

describe("class weights", () => {
  it("counts primary abilities 3, saving throws and CON 2, and the rest 1", () => {
    expect(classWeights(CLASSES.arcanist)).toEqual({
      STR: 1,
      DEX: 1,
      CON: 2,
      INT: 3,
      WIS: 2,
      CHA: 1,
    });
    expect(classWeights(CLASSES.templar)).toEqual({
      STR: 3,
      DEX: 1,
      CON: 2,
      INT: 1,
      WIS: 2,
      CHA: 3,
    });
  });
});

describe("bonus placements", () => {
  it("offers the seven legal placements, all on the background abilities", () => {
    const placements = bonusPlacements(BACKGROUNDS.scholar);
    expect(placements).toHaveLength(7);
    expect(new Set(placements.map((p) => JSON.stringify(p))).size).toBe(7);
    for (const placement of placements) {
      expect(originSpreadValid(placement)).toBe(true);
      for (const ab of Object.keys(placement))
        expect(BACKGROUNDS.scholar).toContain(ab);
    }
  });
});

describe("wasted points", () => {
  it("names the cheaper score that reaches the same modifier", () => {
    expect(cheaperScore(13)).toBe(12);
    expect(cheaperScore(15)).toBe(14);
    expect(cheaperScore(15, 2)).toBe(14);
    expect(cheaperScore(14, 1)).toBe(13);
    expect(cheaperScore(10, 1)).toBe(9);
  });

  it("lets an odd score stand when a +1 bonus lifts it to the next modifier", () => {
    expect(cheaperScore(13, 1)).toBeNull();
    expect(cheaperScore(15, 1)).toBeNull();
    expect(cheaperScore(14)).toBeNull();
    expect(cheaperScore(8)).toBeNull();
  });

  it("keeps only the scores worth buying for each bonus", () => {
    expect(worthBuying(0)).toEqual([8, 10, 12, 14]);
    expect(worthBuying(2)).toEqual([8, 10, 12, 14]);
    expect(worthBuying(1)).toEqual([8, 9, 11, 13, 15]);
  });
});

describe("the recommended spread", () => {
  const cases = distinct(
    Object.entries(CLASSES).flatMap(([cls, traits]) =>
      SAMPLED.map((bg) => ({
        cls,
        bg,
        weights: classWeights(traits),
        options: BACKGROUNDS[bg],
      })),
    ),
  );

  it.each(cases)(
    "matches the true optimum, at its lowest cost, for a $cls with $bg",
    ({ weights, options }) => {
      const rec = recommend(weights, options)!;
      expect({ value: rec.value, spent: rec.spent }).toEqual(
        bruteForce(weights, options),
      );
      expect(valueOf(weights, rec.base, rec.bonuses)).toBe(rec.value);
      expect(pointBuySpent(rec.base)).toBe(rec.spent);
      expect(originSpreadValid(rec.bonuses)).toBe(true);
    },
  );

  it("agrees with the totals in the original algorithm specification", () => {
    const value = (cls: string, bg: string) =>
      recommend(classWeights(CLASSES[cls]), BACKGROUNDS[bg])?.value;
    expect(value("arcanist", "scholar")).toBe(18);
    expect(value("arcanist", "soldier")).toBe(16);
    expect(value("adept", "scholar")).toBe(21);
    expect(value("templar", "novice")).toBe(21);
  });

  it("settles ties the same way every time: the cheaper spread, then the earlier placement", () => {
    expect(
      recommend(classWeights(CLASSES.arcanist), BACKGROUNDS.scholar),
    ).toEqual({
      base: { STR: 12, DEX: 8, CON: 14, INT: 15, WIS: 14, CHA: 8 },
      bonuses: { CON: 2, INT: 1 },
      spent: 27,
      value: 18,
    });
    expect(
      recommend(classWeights(CLASSES.arcanist), BACKGROUNDS.soldier)?.spent,
    ).toBe(26);
  });

  it("recommends nothing when the background offers no abilities", () => {
    expect(recommend(classWeights(CLASSES.arcanist), [])).toBeNull();
  });
});

describe("character-type presets", () => {
  it("offers Caster only to a class that casts at level 1", () => {
    expect(presetOptions({ casterType: "NONE" })).toEqual([
      "Tank",
      "Striker",
      "Skirmisher",
      "Face",
      "Scout",
      "Skill-Focused",
    ]);
    expect(presetOptions({ casterType: "FULL" })).toHaveLength(7);
    expect(presetOptions({ casterType: "HALF" })).toContain("Caster");
    expect(presetOptions({ casterType: "PACT" })).toContain("Caster");
    expect(presetOptions(undefined)).toEqual([]);
  });

  it("keeps the original weights for Tank, Striker and Caster", () => {
    expect(presetWeight(CLASSES.arcanist, "Tank")).toEqual({
      STR: 3,
      DEX: 2,
      CON: 3,
      INT: 1,
      WIS: 1,
      CHA: 1,
    });
    expect(presetWeight(CLASSES.arcanist, "Striker")).toEqual({
      STR: 1,
      DEX: 2,
      CON: 2,
      INT: 3,
      WIS: 1,
      CHA: 1,
    });
    expect(presetWeight(CLASSES.duelist, "Striker")).toEqual({
      STR: 1,
      DEX: 3,
      CON: 2,
      INT: 1,
      WIS: 1,
      CHA: 1,
    });
    expect(presetWeight(CLASSES.votary, "Caster")).toEqual({
      STR: 1,
      DEX: 1,
      CON: 2,
      INT: 1,
      WIS: 3,
      CHA: 1,
    });
    expect(presetWeight(CLASSES.minstrel, "Caster")).toEqual({
      STR: 1,
      DEX: 1,
      CON: 2,
      INT: 1,
      WIS: 2,
      CHA: 3,
    });
  });

  it("weighs the new presets and Skill-Focused with the primary at 3", () => {
    expect(presetWeight(CLASSES.adept, "Skirmisher")).toEqual({
      STR: 1,
      DEX: 3,
      CON: 2,
      INT: 1,
      WIS: 3,
      CHA: 1,
    });
    expect(presetWeight(CLASSES.votary, "Face")).toEqual({
      STR: 1,
      DEX: 1,
      CON: 2,
      INT: 1,
      WIS: 3,
      CHA: 3,
    });
    expect(presetWeight(CLASSES.wildcaller, "Scout")).toEqual({
      STR: 1,
      DEX: 3,
      CON: 2,
      INT: 1,
      WIS: 3,
      CHA: 1,
    });
    expect(presetWeight(CLASSES.arcanist, "Skill-Focused")).toEqual({
      STR: 1,
      DEX: 2,
      CON: 2,
      INT: 3,
      WIS: 2,
      CHA: 2,
    });
  });

  it("falls back to the class weights when no preset is chosen", () => {
    for (const traits of Object.values(CLASSES)) {
      expect(adviceWeights(traits, null)).toEqual(classWeights(traits));
    }
    expect(adviceWeights(CLASSES.arcanist, "Tank")).toEqual(
      presetWeight(CLASSES.arcanist, "Tank"),
    );
  });

  const cases = distinct(
    Object.entries(CLASSES).flatMap(([cls, traits]) =>
      presetOptions({
        casterType: traits.spellcasting ? "FULL" : "NONE",
      }).flatMap((preset) =>
        SAMPLED.map((bg) => ({
          cls,
          preset,
          bg,
          weights: presetWeight(traits, preset),
          options: BACKGROUNDS[bg],
        })),
      ),
    ),
  );

  it.each(cases)(
    "matches the true optimum for a $preset $cls with $bg",
    ({ weights, options }) => {
      const rec = recommend(weights, options)!;
      expect({ value: rec.value, spent: rec.spent }).toEqual(
        bruteForce(weights, options),
      );
      expect(valueOf(weights, rec.base, rec.bonuses)).toBe(rec.value);
      expect(pointBuySpent(rec.base)).toBe(rec.spent);
      expect(originSpreadValid(rec.bonuses)).toBe(true);
    },
  );
});
