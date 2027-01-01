import { describe, expect, it } from "vitest";

import { normalize, type RawContent } from "../app/cc/normalize";
import { rawContent } from "./cc-content";

const raw = rawContent();
const content = normalize(raw);
const byId = <T extends { id: string }>(list: T[], id: string) =>
  list.find((entry) => entry.id === id)!;

describe("normalize", () => {
  it("keeps every entry of every type", () => {
    for (const key of Object.keys(raw) as (keyof RawContent)[]) {
      expect(content[key]).toHaveLength(raw[key].length);
    }
  });

  it("passes the types that need no work through unchanged", () => {
    expect(content.races).toEqual(raw.races);
    expect(content.spells).toEqual(raw.spells);
    expect(content.conditions).toEqual(raw.conditions);
  });
});

describe("classes", () => {
  it("spreads spellcasting into the fields the rules read", () => {
    const arcanist = byId(content.classes, "arcanist");
    expect(arcanist.casterType).toBe("FULL");
    expect(arcanist.spellcastingAbility).toBe("INT");
    expect(arcanist.spellCounts).toEqual({ cantrips: 3, prepared: 4 });
    expect(arcanist.spellSlots).toBe(2);
  });

  it("gives a class without spellcasting nothing to cast", () => {
    const warden = byId(content.classes, "warden");
    expect(warden.casterType).toBe("NONE");
    expect(warden.spellcastingAbility).toBeNull();
    expect(warden.spellCounts).toEqual({ cantrips: 0, prepared: 0 });
    expect(warden.spellSlots).toBe(0);
  });

  it("groups armor and weapon training", () => {
    expect(byId(content.classes, "duelist").proficiencies).toEqual({
      armor: ["light"],
      weapons: { simple: true, martial: ["Finesse", "Light"] },
    });
  });

  it("builds the progression table from the features", () => {
    const { columns, rows } = byId(content.classes, "warden").progression;
    expect(columns).toEqual(["Level", "Proficiency Bonus", "Features"]);
    expect(rows).toHaveLength(5);
    expect(rows[0]).toEqual([1, "+2", "Fighting Style, Hold the Line, Rally"]);
    expect(rows[4]).toEqual([5, "+3", "Extra Attack"]);
  });

  it("names each granted item and labels the option", () => {
    const [a, , c] = byId(content.classes, "warden").startingEquipment;
    expect(a.grants[3]).toEqual({
      text: "4 × Javelin",
      quantity: 4,
      itemId: "javelin",
      choosableFrom: null,
    });
    expect(a.label).toBe(
      "Chain Mail, Longsword, Shield, 4 × Javelin, Traveler’s Pack, 4 GP",
    );
    expect(c).toEqual({ key: "C", label: "155 GP", grants: [], goldCp: 15500 });
  });
});

describe("backgrounds", () => {
  it("opens a spell list through an initiate feat", () => {
    expect(byId(content.backgrounds, "scholar").initiateClassIds).toEqual([
      "arcanist",
    ]);
    expect(byId(content.backgrounds, "soldier").initiateClassIds).toEqual([]);
  });

  it("turns a fixed tool into a grant and a tool choice into a group", () => {
    expect(byId(content.backgrounds, "cutpurse").tool).toEqual({
      text: "Lockpicks",
      quantity: 1,
      itemId: "lockpicks",
      choosableFrom: null,
    });
    expect(byId(content.backgrounds, "entertainer").tool).toEqual({
      text: "One musical instrument of your choice",
      quantity: 1,
      itemId: null,
      choosableFrom: "instrument",
    });
  });
});

describe("monsters", () => {
  it("works out experience and proficiency from the challenge", () => {
    const rat = byId(content.monsters, "giant-rat");
    expect([rat.xp, rat.proficiencyBonus]).toEqual([25, 2]);
    const troll = byId(content.monsters, "troll");
    expect([troll.xp, troll.proficiencyBonus]).toEqual([1800, 3]);
    const bat = byId(content.monsters, "cave-bat");
    expect([bat.xp, bat.proficiencyBonus]).toEqual([10, 2]);
  });

  it("tabulates ability scores with their modifiers", () => {
    expect(byId(content.monsters, "troll").abilityTable).toEqual({
      columns: ["STR", "DEX", "CON", "INT", "WIS", "CHA"],
      rows: [["18 (+4)", "13 (+1)", "20 (+5)", "7 (−2)", "9 (−1)", "7 (−2)"]],
    });
  });
});

describe("bad content fails loudly", () => {
  it("throws on an item id the equipment file lacks", () => {
    const [warden, ...rest] = raw.classes;
    const broken = {
      ...warden,
      startingEquipment: [
        { key: "A", goldCp: 0, grants: [{ itemId: "lightsaber" }] },
      ],
    };
    expect(() => normalize({ ...raw, classes: [broken, ...rest] })).toThrow(
      "Unknown item: lightsaber",
    );
  });

  it("throws on a feat id the feats file lacks", () => {
    const [first, ...rest] = raw.backgrounds;
    const broken = { ...first, featId: "nope" };
    expect(() => normalize({ ...raw, backgrounds: [broken, ...rest] })).toThrow(
      "Unknown feat: nope",
    );
  });

  it("throws on a challenge with no experience value", () => {
    const [first, ...rest] = raw.monsters;
    const broken = { ...first, challenge: "30" };
    expect(() => normalize({ ...raw, monsters: [broken, ...rest] })).toThrow(
      "Unknown challenge: 30",
    );
  });
});
