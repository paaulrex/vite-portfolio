import { createElement } from "react";
import { describe, expect, it } from "vitest";

import {
  ABILITIES,
  abilityModifier,
  formatModifier,
  POINT_BUY_MIN,
} from "../app/cc/abilities";
import { AttributeStep } from "../app/cc/attributes";
import { getBg, getClass } from "../app/cc/catalog";
import {
  createDraft,
  type AbilityScores,
  type Character,
  type CharacterTypePreset,
} from "../app/cc/character";
import { adviceWeights, presetOptions, recommend } from "../app/cc/optimizer";
import { PRESETS } from "../app/cc/presets";
import {
  isStepValid,
  setAbilityMethod,
  setAbilityScore,
  setBackground,
  setCharacterTypePresetChoice,
  setClass,
  setOriginBonuses,
  setRolledPool,
} from "../app/cc/progress";
import { strictRandom } from "../app/cc/random";
import { derived } from "../app/cc/sheets";
import { seedFromFiles, seeded } from "./cc-content";
import {
  fieldset,
  pressable,
  pressableText,
  radios,
  select,
  selectLabelled,
  tableRows,
} from "./cc-html";
import { render, text } from "./render";

seedFromFiles();

const show = (character: Character) =>
  render(createElement(AttributeStep, { character, onChange: () => {} }));

/** A Warden with the Soldier background (STR, DEX, CON), ready for scores. */
const ready = setBackground(setClass(createDraft(), "warden"), "soldier");
const by = (method: "standard" | "pointbuy" | "roll", c = ready) =>
  setAbilityMethod(c, method);

const withScores = (c: Character, scores: Partial<AbilityScores>) =>
  ABILITIES.reduce(
    (next, ability) =>
      scores[ability] === undefined
        ? next
        : setAbilityScore(next, ability, scores[ability]),
    c,
  );

const names = (options: { name: string }[] | null) =>
  options?.map((o) => o.name);

describe("attribute step", () => {
  it("needs a class and a background first", () => {
    expect(text(show(setClass(createDraft(), "warden")))).toBe(
      "Pick a class and a background first.",
    );
  });

  it("offers the three methods, and no scores until one is picked", () => {
    const html = show(ready);
    expect(radios(fieldset(html, "Method"))).toMatchObject([
      { label: "Standard array 15 14 13 12 10 8", checked: false },
      { label: "Point buy 27 points", checked: false },
      { label: "Roll 4d6, drop the lowest", checked: false },
    ]);
    expect(tableRows(html, "Ability scores")).toEqual([]);
    expect(select(html, "Role \\(optional\\)")).toBeNull();
    expect(text(html)).not.toContain("Point-buy advice");
  });

  it("offers each ability the standard scores the others haven't taken", () => {
    const html = show(withScores(by("standard"), { STR: 15, DEX: 14 }));
    expect(radios(fieldset(html, "Method"))[0].checked).toBe(true);
    const str = selectLabelled(html, "STR score")!;
    expect(names(str)).toEqual(["—", "15", "13", "12", "10", "8"]);
    expect(str.find((o) => o.selected)?.name).toBe("15");
    expect(names(selectLabelled(html, "CON score"))).toEqual([
      "—",
      "13",
      "12",
      "10",
      "8",
    ]);
    expect(tableRows(html, "Ability scores")[0]).toBe("STR 15 — 15 +2");
  });

  it("asks for a roll, then offers the rolled scores, repeats and all", () => {
    const before = show(by("roll"));
    expect(pressableText(before, "Roll six scores")).toBe(true);
    expect(tableRows(before, "Ability scores")).toEqual([]);

    const rolled = setRolledPool(by("roll"), [12, 15, 8, 12, 10, 9]);
    const html = show(setAbilityScore(rolled, "STR", 12));
    expect(pressableText(html, "Roll again")).toBe(true);
    expect(text(html)).toContain("Rolled 15, 12, 12, 10, 9, 8");
    // STR took one 12, and the other is still free.
    expect(names(selectLabelled(html, "DEX score"))).toEqual([
      "—",
      "15",
      "12",
      "10",
      "9",
      "8",
    ]);
    const both = show(
      setAbilityScore(setAbilityScore(rolled, "STR", 12), "DEX", 12),
    );
    expect(names(selectLabelled(both, "CON score"))).not.toContain("12");
  });

  it("buys points between 8 and 15 without going over 27", () => {
    const fresh = show(by("pointbuy"));
    expect(text(fresh)).toContain("0 of 27 points spent");
    for (const ability of ABILITIES) {
      expect(pressable(fresh, `Lower ${ability}`), ability).toBe(false);
      expect(pressable(fresh, `Raise ${ability}`), ability).toBe(true);
    }

    // 9 + 9 + 7 + 1 = 26: one point left, and 14 to 15 costs two.
    const html = show(
      withScores(by("pointbuy"), { STR: 15, DEX: 15, CON: 14, INT: 9 }),
    );
    expect(text(html)).toContain("26 of 27 points spent");
    expect(pressable(html, "Raise STR")).toBe(false);
    expect(pressable(html, "Raise CON")).toBe(false);
    expect(pressable(html, "Raise INT")).toBe(true);
    expect(pressable(html, "Raise WIS")).toBe(true);
    expect(pressable(html, "Lower STR")).toBe(true);
    expect(pressable(html, "Lower WIS")).toBe(false);
  });

  it("offers a role only for point buy, and Caster only to casters", () => {
    expect(select(show(by("standard")), "Role \\(optional\\)")).toBeNull();

    const warden = show(by("pointbuy"));
    expect(names(select(warden, "Role \\(optional\\)"))).toEqual([
      "None",
      ...presetOptions(getClass("warden")),
    ]);
    expect(presetOptions(getClass("warden"))).not.toContain("Caster");
    expect(text(warden)).toContain(
      "Caster isn’t offered: a Warden casts no spells of its own.",
    );

    const arcanist = show(by("pointbuy", setClass(ready, "arcanist")));
    expect(names(select(arcanist, "Role \\(optional\\)"))).toContain("Caster");
    expect(text(arcanist)).not.toContain("Caster isn’t offered");

    const tank = show(setCharacterTypePresetChoice(by("pointbuy"), "Tank"));
    const role = select(tank, "Role \\(optional\\)")!;
    expect(role.filter((o) => o.selected).map((o) => o.name)).toEqual(["Tank"]);
    expect(text(tank)).toContain(PRESETS.Tank.blurb);
  });

  it("places the background's bonuses as +2 and +1, or +1 three times", () => {
    const none = show(ready);
    expect(text(fieldset(none, "Soldier bonuses"))).toContain(
      "STR +0 DEX +0 CON +0 0 of 3 placed",
    );

    const two = show(setOriginBonuses(by("standard"), { STR: 2 }));
    expect(text(two)).toContain("2 of 3 placed");
    expect(pressable(two, "Raise STR bonus")).toBe(false);
    expect(pressable(two, "Raise DEX bonus")).toBe(true);
    expect(pressable(two, "Lower STR bonus")).toBe(true);
    expect(pressable(two, "Lower DEX bonus")).toBe(false);
    expect(tableRows(two, "Ability scores")[0]).toBe("STR — +2 — —");

    const full = show(setOriginBonuses(ready, { DEX: 1, STR: 1, CON: 1 }));
    expect(text(full)).toContain("3 of 3 placed");
    for (const ability of ["STR", "DEX", "CON"]) {
      expect(pressable(full, `Raise ${ability} bonus`), ability).toBe(false);
    }
  });

  it("flags point-buy scores that cost more than they give", () => {
    expect(text(show(by("pointbuy")))).toContain(
      "Point-buy advice No wasted points",
    );
    const html = show(
      setOriginBonuses(withScores(by("pointbuy"), { STR: 14 }), { STR: 1 }),
    );
    expect(text(html)).toContain("1 score wastes points");
    expect(text(html)).toContain(
      "STR 14 + 1 gives +2, the same as 13 + 1, which costs 2 points less.",
    );
  });

  it("recommends the optimizer's spread, and explains it", () => {
    const cases: [string, string, CharacterTypePreset | null][] = [
      ["warden", "soldier", null],
      ["arcanist", "scholar", null],
      ["warden", "soldier", "Tank"],
      ["minstrel", "entertainer", "Face"],
    ];
    for (const [classId, bgId, preset] of cases) {
      const c = setCharacterTypePresetChoice(
        by("pointbuy", setBackground(setClass(createDraft(), classId), bgId)),
        preset,
      );
      const cls = getClass(classId)!;
      const bg = getBg(bgId)!;
      const weights = adviceWeights(cls, preset);
      const rec = recommend(weights, bg.abilityOptions)!;
      const html = show(c);

      const rows = tableRows(html, "Recommended scores");
      expect(rows).toHaveLength(6);
      ABILITIES.forEach((ability, i) => {
        const score = rec.base[ability];
        const bonus = rec.bonuses[ability] ?? 0;
        const total = score + bonus;
        expect(rows[i], `${classId} ${ability}`).toMatch(
          new RegExp(
            `^${ability} ${score} ${bonus ? `\\+${bonus}` : "—"} ${total} ${formatModifier(abilityModifier(total)).replace("+", "\\+")} \\S`,
          ),
        );
      });
      expect(text(html)).toContain(`using ${rec.spent} of 27 points`);
      expect(text(html)).toContain(
        ABILITIES.map((a) => `${a} ${weights[a]}`).join(", "),
      );
      if (preset) expect(text(html)).toContain(`in the ${preset} role`);
    }
  });

  it("says why, with the right article for the class", () => {
    const why = (classId: string, bgId: string) =>
      tableRows(
        show(
          by("pointbuy", setBackground(setClass(createDraft(), classId), bgId)),
        ),
        "Recommended scores",
      );
    expect(why("warden", "soldier")[0]).toContain("Main ability for a Warden.");
    expect(why("arcanist", "scholar")[3]).toContain(
      "Main ability for an Arcanist.",
    );
    expect(why("arcanist", "scholar")[2]).toContain(
      "Constitution adds hit points for every class.",
    );
  });

  it("writes the recommended scores and bonuses in one go", () => {
    const c = by("pointbuy");
    const before = show(c);
    expect(pressableText(before, "Use these scores")).toBe(true);
    expect(text(before)).toContain(
      "Replaces your scores and your background bonuses.",
    );

    // No clicks without a DOM, so build what the button writes and show that.
    const rec = recommend(
      adviceWeights(getClass("warden")!, null),
      getBg("soldier")!.abilityOptions,
    )!;
    const used = setOriginBonuses(withScores(c, rec.base), rec.bonuses);
    expect(isStepValid("attributes", used)).toBe(true);
    const after = show(used);
    expect(pressableText(after, "Use these scores")).toBe(false);
    expect(text(after)).toContain("These are your scores now.");
  });

  it("works out the derived numbers from the picks so far", () => {
    const empty = text(show(ready));
    expect(empty).toContain("Hit points — 10 + CON");
    expect(empty).toContain("Proficiency +2 Level 1");

    for (const preset of ["Tank", "Caster", "Scout"] as const) {
      const c = strictRandom(preset, seeded(3));
      const d = derived(c);
      const cls = getClass(c.classId)!;
      const shown = text(show(c));
      expect(shown).toContain(`Hit points ${d.hitPoints} ${cls.hitDie} + CON`);
      expect(shown).toContain(`Armor class ${d.armorClass} Armor + DEX`);
      expect(shown).toContain(`Speed ${d.speed} ft`);
      expect(shown).toContain(
        `Initiative ${formatModifier(d.initiative!)} DEX`,
      );
      expect(shown).toContain(`Passive Perception ${d.passivePerception}`);

      const saves = render(
        createElement(AttributeStep, { character: c, onChange: () => {} }),
      ).match(/<ul[^>]*aria-label="Saving throws"[^>]*>([\s\S]*?)<\/ul>/)![1];
      const chips = [...saves.matchAll(/<li([^>]*)>([\s\S]*?)<\/li>/g)];
      expect(chips.map(([, , inner]) => text(inner))).toEqual(
        d.savingThrows.map((s) => `${s.ability} ${formatModifier(s.modifier)}`),
      );
      // Only the class's saves are marked as proficient.
      expect(chips.filter(([, attrs]) => attrs.includes("class=")).length).toBe(
        cls.savingThrows.length,
      );
    }
  });

  it("starts point buy at 8 across the board", () => {
    const rows = tableRows(show(by("pointbuy")), "Ability scores");
    expect(rows).toHaveLength(6);
    for (const row of rows) {
      expect(row).toContain(`${POINT_BUY_MIN} — ${POINT_BUY_MIN} −1`);
    }
  });
});
