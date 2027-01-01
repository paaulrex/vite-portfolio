/** The parts of the copied rules that changed for this build's content. */
import { describe, expect, it } from "vitest";

import {
  equipmentInGroup,
  spellBudget,
  spellLists,
  getBg,
  getClass,
} from "../app/cc/catalog";
import { createDraft, type Character } from "../app/cc/character";
import {
  buyItem,
  isStepValid,
  setBackground,
  setClass,
} from "../app/cc/progress";
import { attackRows, derived, spellDerived } from "../app/cc/sheets";
import { seedFromFiles } from "./cc-content";

seedFromFiles();

const SCORES = { STR: 10, DEX: 16, CON: 12, INT: 14, WIS: 12, CHA: 10 };

/** A character with flat scores, so a test only has to set what it checks. */
function character(classId: string, backgroundId: string): Character {
  const c = setBackground(setClass(createDraft(), classId), backgroundId);
  return {
    ...c,
    abilities: { ...c.abilities, method: "standard", base: SCORES },
  };
}

describe("setBackground", () => {
  it("grants the background's feat, and swaps it with the background", () => {
    const c = setBackground(createDraft(), "soldier");
    expect(c.featIds).toEqual(["heavy-hitter"]);
    expect(setBackground(c, "scholar").featIds).toEqual(["initiate-arcanist"]);
  });
});

describe("initiate feats", () => {
  it("open the feat's class list on top of the class's own", () => {
    const votary = getClass("votary");
    expect(spellLists(votary, getBg("scholar"))).toEqual([
      "votary",
      "arcanist",
    ]);
    expect(spellLists(getClass("warden"), getBg("scholar"))).toEqual([
      "arcanist",
    ]);
  });

  it("add two cantrips and one spell to the budget", () => {
    expect(spellBudget(getClass("warden"), getBg("scholar"))).toEqual({
      cantrips: 2,
      prepared: 1,
    });
    expect(spellBudget(getClass("arcanist"), getBg("scholar"))).toEqual({
      cantrips: 5,
      prepared: 5,
    });
  });
});

describe("spellcasting ability", () => {
  it("comes from the class", () => {
    expect(spellDerived(character("minstrel", "soldier"))).toMatchObject({
      ability: "CHA",
      saveDC: 10,
      attackBonus: 2,
      slots: 2,
    });
  });

  it("comes from the initiate feat's class when the class can't cast", () => {
    expect(spellDerived(character("warden", "scholar"))).toMatchObject({
      ability: "INT",
      slots: 0,
    });
  });

  it("is absent for a non-caster without an initiate feat", () => {
    expect(spellDerived(character("warden", "soldier"))).toEqual({ slots: 0 });
  });
});

describe("weapon proficiency", () => {
  const bonusFor = (classId: string, itemId: string) =>
    attackRows(buyItem(character(classId, "soldier"), itemId)).find(
      (row) => row.id === itemId,
    )?.bonus;

  it("adds proficiency for a martial weapon only when the class has martial training", () => {
    expect(bonusFor("warden", "longsword")).toBe("+2");
    expect(bonusFor("arcanist", "longsword")).toBe("+0");
  });

  it("honors training limited to weapons with certain properties", () => {
    // DEX 16: +3 for a finesse rapier, plus +2 when proficient.
    expect(bonusFor("duelist", "rapier")).toBe("+5");
    expect(bonusFor("duelist", "longsword")).toBe("+0");
    expect(bonusFor("adept", "shortsword")).toBe("+5");
  });

  it("always covers simple weapons", () => {
    expect(bonusFor("arcanist", "dagger")).toBe("+5");
  });
});

describe("tool choices", () => {
  it("offer every item in the background's group", () => {
    const tools = equipmentInGroup("instrument").map((eq) => eq.id);
    expect(tools).toEqual(["lute", "flute", "hand-drum", "fiddle"]);
  });

  it("must be made before the background step is valid", () => {
    const c = setBackground({ ...createDraft(), name: "Ash" }, "entertainer");
    expect(isStepValid("background", c)).toBe(false);
    expect(isStepValid("background", { ...c, toolChoiceId: "lute" })).toBe(
      true,
    );
  });
});

describe("armor class", () => {
  // DEX 16 (+3), CON 12 (+1), WIS 12 (+1), and nothing owned yet.
  const ac = (c: Character, ...items: string[]) =>
    derived({ ...c, purchasedItemIds: items }).armorClass;

  it("is 10 + DEX in no armor, and the best armor owned otherwise", () => {
    const warden = character("warden", "soldier");
    expect(ac(warden)).toBe(13);
    expect(ac(warden, "leather-coat")).toBe(14);
    expect(ac(warden, "half-plate")).toBe(17);
    expect(ac(warden, "leather-coat", "chain-mail")).toBe(16);
  });

  it("adds one shield, however many are owned", () => {
    const warden = character("warden", "soldier");
    expect(ac(warden, "shield")).toBe(15);
    expect(ac(warden, "shield", "shield")).toBe(15);
  });

  it("gives Bulwark +1 only in armor", () => {
    const bulwark = {
      ...character("warden", "soldier"),
      fightingStyleId: "bulwark",
    };
    expect(ac(bulwark)).toBe(13);
    expect(ac(bulwark, "chain-mail")).toBe(17);
    expect(ac(bulwark, "chain-mail", "shield")).toBe(19);
  });

  it("lets a Vanguard add CON in no armor, shield and all", () => {
    const vanguard = character("vanguard", "soldier");
    expect(ac(vanguard)).toBe(14);
    expect(ac(vanguard, "shield")).toBe(16);
    expect(ac(vanguard, "chain-mail")).toBe(16);
    expect(ac(vanguard, "leather-coat")).toBe(14);
  });

  it("lets an Adept add WIS, but only with no armor and no shield", () => {
    const adept = character("adept", "soldier");
    expect(ac(adept)).toBe(14);
    // 10 + DEX + a shield beats 10 + DEX + WIS by one.
    expect(ac(adept, "shield")).toBe(15);
    expect(
      ac(
        {
          ...adept,
          abilities: { ...adept.abilities, base: { ...SCORES, WIS: 18 } },
        },
        "shield",
      ),
    ).toBe(17);
  });
});
