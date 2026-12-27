import { createElement, type FunctionComponent } from "react";
import { describe, expect, it } from "vitest";

import { formatModifier } from "../app/cc/abilities";
import {
  catalog,
  classSkillOptions,
  equipmentInGroup,
  expertiseCounts,
  getBg,
  getClass,
  getSkill,
  getSpell,
  purchaseableEquipment,
  spellBudget,
  spellOptions,
} from "../app/cc/catalog";
import { createDraft, type Character } from "../app/cc/character";
import { formatCoins } from "../app/cc/currency";
import {
  buyItem,
  setBackground,
  setClass,
  setEquipmentChoice,
  setFightingStyle,
  setName,
  setRace,
  setSizeChoice,
  toggleSkill,
} from "../app/cc/progress";
import { strictRandom } from "../app/cc/random";
import { skillRows, spellDerived } from "../app/cc/sheets";
import {
  BackgroundStep,
  ClassStep,
  EquipmentStep,
  NameStep,
  RaceStep,
  SkillsStep,
  SpellsStep,
  type StepProps,
} from "../app/cc/steps";
import { seedFromFiles, seeded } from "./cc-content";
import { checkboxes, fieldset, radios, select } from "./cc-html";
import { render, text } from "./render";

seedFromFiles();

const noop = () => {};
const draft = createDraft();
const show = (Step: FunctionComponent<StepProps>, character: Character) =>
  render(createElement(Step, { character, onChange: noop }));

describe("name step", () => {
  it("labels the field and shows the name so far", () => {
    const html = show(NameStep, setName(draft, "Ash"));
    const id = html.match(/<label for="([^"]*)"[^>]*>Character name</)![1];
    expect(html).toMatch(new RegExp(`<input[^>]*id="${id}"[^>]*value="Ash"`));
  });
});

describe("race step", () => {
  it("offers every race as one group of radios, none picked at first", () => {
    const html = show(RaceStep, draft);
    const tiles = radios(fieldset(html, "Race"));
    expect(tiles.map((t) => t.label)).toEqual(
      catalog.races.map((r) =>
        [`${r.name} ${r.speed} ft`, r.darkvisionFt === null ? [] : "Darkvision"]
          .flat()
          .join(" · "),
      ),
    );
    expect(new Set(tiles.map((t) => t.group)).size).toBe(1);
    expect(tiles.some((t) => t.checked)).toBe(false);
    expect(text(html)).toContain("Pick a race to see its traits.");
  });

  it("shows the picked race in full", () => {
    for (const race of catalog.races) {
      const html = show(RaceStep, setRace(draft, race.id));
      const picked = radios(fieldset(html, "Race")).filter((t) => t.checked);
      expect(picked.map((t) => t.label.split(" ")[0])).toEqual([race.name]);
      expect(text(html)).toContain(`Chosen race ${race.name}`);
      expect(text(html)).toContain(race.summary);
    }
  });

  it("asks for a size only when the race comes in two", () => {
    for (const race of catalog.races) {
      const c = setRace(draft, race.id);
      const sizes = radios(fieldset(show(RaceStep, c), "Size"));
      if (race.sizes.length === 1) {
        expect(sizes, race.name).toEqual([]);
        continue;
      }
      expect(sizes.map((s) => s.label.split(" ")[0])).toEqual(race.sizes);
      // The first size counts until another is picked.
      expect(sizes.map((s) => s.checked)).toEqual([true, false]);
      const other = radios(
        fieldset(show(RaceStep, setSizeChoice(c, race.sizes[1])), "Size"),
      );
      expect(other.map((s) => s.checked)).toEqual([false, true]);
    }
  });
});

describe("class step", () => {
  it("offers every class with its hit die, primary ability, and casting", () => {
    const tiles = radios(fieldset(show(ClassStep, draft), "Class"));
    expect(tiles.map((t) => t.label)).toEqual(
      catalog.classes.map((k) =>
        [
          k.name,
          `d${k.hitDie} · ${k.primaryAbilities.join("/")}`,
          k.casterType === "NONE" ? [] : "· Caster",
        ]
          .flat()
          .join(" "),
      ),
    );
  });

  it("shows the picked class in full", () => {
    for (const cls of catalog.classes) {
      const html = show(ClassStep, setClass(draft, cls.id));
      expect(text(html)).toContain(`Chosen class ${cls.name}`);
      expect(text(html)).toContain(cls.summary);
      expect(html).toContain(`aria-label="${cls.name} progression"`);
    }
  });

  it("asks for a fighting style only when the class gets one at level 1", () => {
    for (const cls of catalog.classes) {
      const options = select(
        show(ClassStep, setClass(draft, cls.id)),
        "Fighting style",
      );
      if (cls.fightingStyleAt !== 1) {
        expect(options, cls.name).toBeNull();
        continue;
      }
      expect(options!.map((o) => o.name)).toEqual([
        "Choose a style",
        ...cls.fightingStyles.map((s) => s.name),
      ]);
      expect(options![0].selected).toBe(true);
    }
  });

  it("explains the fighting style that's picked", () => {
    const warden = getClass("warden")!;
    const style = warden.fightingStyles[1];
    const html = show(
      ClassStep,
      setFightingStyle(setClass(draft, warden.id), style.id),
    );
    const options = select(html, "Fighting style")!;
    expect(options.filter((o) => o.selected).map((o) => o.name)).toEqual([
      style.name,
    ]);
    expect(text(html)).toContain(style.note);
  });
});

describe("background step", () => {
  it("offers every background with the abilities it raises", () => {
    const html = show(BackgroundStep, draft);
    const tiles = radios(fieldset(html, "Background"));
    expect(tiles.map((t) => t.label)).toEqual(
      catalog.backgrounds.map((b) => `${b.name} ${b.abilityOptions.join(" ")}`),
    );
    expect(text(html)).toContain("Pick a background to see what it gives.");
  });

  it("asks for a tool only when the background lets you choose one", () => {
    for (const bg of catalog.backgrounds) {
      const html = show(BackgroundStep, setBackground(draft, bg.id));
      expect(text(html)).toContain(`Chosen background ${bg.name}`);
      const options = select(html, bg.tool.text);
      if (bg.tool.choosableFrom === null) {
        expect(options, bg.name).toBeNull();
        continue;
      }
      expect(options!.map((o) => o.name)).toEqual([
        "Choose one",
        ...equipmentInGroup(bg.tool.choosableFrom).map((item) => item.name),
      ]);
    }
  });
});

describe("equipment step", () => {
  const ready = setBackground(setClass(draft, "warden"), "soldier");
  const geared = setEquipmentChoice(
    setEquipmentChoice(ready, "class", "A"),
    "background",
    "A",
  );

  /** Each Buy button's item, and whether it can be pressed. */
  const buyable = (html: string) =>
    [...html.matchAll(/<button([^>]*)aria-label="Buy ([^"]*)"([^>]*)>/g)].map(
      ([, before, name, after]) => ({
        name,
        enabled: !/\bdisabled=""/.test(before + after),
      }),
    );

  it("needs a class and a background first", () => {
    expect(text(show(EquipmentStep, setClass(draft, "warden")))).toBe(
      "Pick a class and a background first.",
    );
  });

  it("offers the class's and the background's gear, or their gold", () => {
    const html = show(EquipmentStep, ready);
    const cls = radios(fieldset(html, "Warden gear"));
    const bg = radios(fieldset(html, "Soldier gear"));
    expect(cls.map((t) => t.label)).toEqual(
      getClass("warden")!.startingEquipment.map((o) => o.label),
    );
    expect(bg.length).toBe(2);
    expect([...cls, ...bg].some((t) => t.checked)).toBe(false);
    expect(cls[0].group).not.toBe(bg[0].group);

    const picked = radios(fieldset(show(EquipmentStep, geared), "Warden gear"));
    expect(picked.map((t) => t.checked)).toEqual([true, false, false]);
  });

  it("shows the purse, and lets you buy only what it covers", () => {
    const html = show(EquipmentStep, geared);
    const stock = purchaseableEquipment();
    expect(text(html)).toContain(`${formatCoins(geared.walletCp)} to spend`);
    expect(text(html)).toContain(`${stock.length} of ${stock.length} items`);

    const buttons = buyable(html);
    expect(buttons.map((b) => b.name)).toEqual(stock.map((i) => i.name));
    stock.forEach((item, i) => {
      expect(buttons[i].enabled, item.name).toBe(
        item.costCp <= geared.walletCp,
      );
    });
    expect(buttons.some((b) => b.enabled)).toBe(true);
    expect(buttons.some((b) => !b.enabled)).toBe(true);
  });

  it("lists what was bought, with a way to sell it back", () => {
    const cart = buyItem(buyItem(buyItem(geared, "dagger"), "dagger"), "torch");
    const html = show(EquipmentStep, cart);
    const bought = html.match(
      /<ul[^>]*aria-label="Bought"[^>]*>([\s\S]*?)<\/ul>/,
    )![1];
    expect(text(bought)).toBe("2 × Dagger Sell one Torch Sell one");
    expect(bought).toContain('aria-label="Sell one Dagger"');
    expect(text(html)).toContain("Sell everything");
    expect(text(html)).toContain(`${formatCoins(cart.walletCp)} to spend`);
  });

  it("says when the purse is overspent, and sells nothing more", () => {
    const html = show(EquipmentStep, { ...geared, walletCp: -150 });
    expect(text(html)).toContain("Overspent by 1 GP 5 SP");
    expect(buyable(html).every((b) => !b.enabled)).toBe(true);
  });
});

describe("skills step", () => {
  const ready = setBackground(setClass(draft, "warden"), "soldier");

  it("needs a class and a background first", () => {
    expect(text(show(SkillsStep, setClass(draft, "warden")))).toBe(
      "Pick a class and a background first.",
    );
  });

  it("offers the class's skills, less the ones the background gives", () => {
    const html = show(SkillsStep, ready);
    expect(text(html)).toContain(
      "Your Soldier background already trains you in Athletics and Intimidation, so they’re left off the list. Pick 2 more from the Warden list.",
    );
    const tiles = checkboxes(fieldset(html, "Warden skills"));
    expect(tiles.map((t) => t.label)).toEqual(
      classSkillOptions(getClass("warden")!, getBg("soldier")).map(
        (id) => `${getSkill(id)!.name} ${getSkill(id)!.ability}`,
      ),
    );
    expect(tiles.map((t) => t.label)).not.toContain("Athletics STR");
    expect(tiles.some((t) => t.checked || t.disabled)).toBe(false);
    expect(text(html)).toContain("0 of 2 picked");
  });

  it("holds the rest back once every pick is made", () => {
    const [a, b] = classSkillOptions(getClass("warden")!, getBg("soldier"));
    const full = toggleSkill(toggleSkill(ready, a, 2), b, 2);
    const html = show(SkillsStep, full);
    const tiles = checkboxes(fieldset(html, "Warden skills"));
    expect(tiles.filter((t) => t.checked)).toHaveLength(2);
    expect(tiles.every((t) => t.checked !== t.disabled)).toBe(true);
    expect(text(html)).toContain("2 of 2 picked. Clear one to pick another.");
  });

  it("asks for expertise only from classes that get it at level 1", () => {
    for (const cls of catalog.classes) {
      const c = setBackground(setClass(draft, cls.id), "cutpurse");
      const tiles = checkboxes(fieldset(show(SkillsStep, c), "Expertise"));
      if (expertiseCounts(cls, 1) === 0) {
        expect(tiles, cls.name).toEqual([]);
        continue;
      }
      // Until a class pick is made, only the background's skills qualify.
      expect(tiles.map((t) => t.label)).toEqual([
        "Sleight of Hand DEX",
        "Stealth DEX",
      ]);
    }
    expect(
      catalog.classes.filter((cls) => expertiseCounts(cls, 1) > 0).length,
    ).toBeGreaterThan(0);
  });

  it("lists every skill's bonus, and where each proficiency comes from", () => {
    const tank = strictRandom("Tank", seeded(1));
    const html = show(SkillsStep, tank);
    const rows = skillRows(tank);
    const table = html.match(/<table[^>]*>([\s\S]*?)<\/table>/)![1];
    const shown = [...table.matchAll(/<tr[^>]*>([\s\S]*?)<\/tr>/g)]
      .slice(1)
      .map(([, row]) => text(row));
    expect(shown).toHaveLength(catalog.skills.length);
    rows.forEach((row, i) => {
      const from = row.source ? ` · ${row.source.label}` : "";
      expect(shown[i]).toBe(
        `${row.name} ${row.ability}${from} ${formatModifier(row.bonus!)}`,
      );
    });
    expect(rows.filter((r) => r.source).length).toBe(4);
  });
});

describe("spells step", () => {
  it("says so when the character casts nothing", () => {
    const c = setBackground(setClass(draft, "warden"), "soldier");
    expect(text(show(SpellsStep, c))).toBe(
      "This character doesn’t cast spells.",
    );
  });

  it("splits the class's list into cantrips and 1st-level spells", () => {
    const c = setBackground(setClass(draft, "arcanist"), "soldier");
    const html = show(SpellsStep, c);
    const options = spellOptions(getClass("arcanist"), getBg("soldier"));
    const budget = spellBudget(getClass("arcanist"), getBg("soldier"));
    expect(text(html)).toContain(
      `Your spells come from the Arcanist list. Pick ${budget.cantrips} cantrips and ${budget.prepared} 1st-level spells.`,
    );
    const labels = (legend: string) =>
      checkboxes(fieldset(html, legend)).map((t) => t.label);
    const tile = (s: (typeof options)[number]) =>
      [
        s.name,
        [s.school, s.concentration ? "Concentration" : []].flat().join(" · "),
      ].join(" ");
    expect(labels("Cantrips")).toEqual(
      options.filter((s) => s.level === 0).map(tile),
    );
    expect(labels("1st-level spells")).toEqual(
      options.filter((s) => s.level === 1).map(tile),
    );
    expect(text(html)).toContain("Pick a spell to read what it does here.");
  });

  it("adds a background's list, and counts one spell as one", () => {
    const c = setBackground(setClass(draft, "warden"), "novice");
    const html = show(SpellsStep, c);
    expect(text(html)).toContain(
      "Your spells come from the Votary list. Pick 2 cantrips and 1 1st-level spell.",
    );
    // A Warden has no slots of its own to show.
    expect(text(html)).not.toContain("1st-level slots");
  });

  it("leaves out cantrips when the class gets none", () => {
    const c = setBackground(setClass(draft, "templar"), "soldier");
    const html = show(SpellsStep, c);
    expect(fieldset(html, "Cantrips")).toBe("");
    expect(
      checkboxes(fieldset(html, "1st-level spells")).length,
    ).toBeGreaterThan(0);
    expect(text(html)).toContain("Pick 2 1st-level spells.");
  });

  it("fills each group to its count, and shows the last spell picked", () => {
    const caster = strictRandom("Caster", seeded(2));
    const html = show(SpellsStep, caster);
    for (const legend of ["Cantrips", "1st-level spells"]) {
      const tiles = checkboxes(fieldset(html, legend));
      expect(
        tiles.every((t) => t.checked !== t.disabled),
        legend,
      ).toBe(true);
    }
    const last = getSpell(caster.spellIds.at(-1)!)!;
    expect(text(html)).toContain(`Chosen spell ${last.name}`);

    const magic = spellDerived(caster);
    expect(text(html)).toContain(
      `Spell save DC ${magic.saveDC} 8 + proficiency + ${magic.ability}`,
    );
    expect(text(html)).toContain(
      `Spell attack ${formatModifier(magic.attackBonus!)}`,
    );
  });
});
