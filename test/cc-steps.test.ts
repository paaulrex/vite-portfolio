import { createElement, type FunctionComponent } from "react";
import { describe, expect, it } from "vitest";

import {
  catalog,
  equipmentInGroup,
  getClass,
  purchaseableEquipment,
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
} from "../app/cc/progress";
import {
  BackgroundStep,
  ClassStep,
  EquipmentStep,
  NameStep,
  RaceStep,
  type StepProps,
} from "../app/cc/steps";
import { seedFromFiles } from "./cc-content";
import { render, text } from "./render";

seedFromFiles();

const noop = () => {};
const draft = createDraft();
const show = (Step: FunctionComponent<StepProps>, character: Character) =>
  render(createElement(Step, { character, onChange: noop }));

type Radio = { group: string; checked: boolean; label: string };

/** Every radio in `html`, with the text of the label around it. */
function radios(html: string): Radio[] {
  return [...html.matchAll(/<label[^>]*>([\s\S]*?)<\/label>/g)].flatMap(
    ([, inner]) => {
      const input = inner.match(/<input[^>]*type="radio"[^>]*>/)?.[0];
      if (!input) return [];
      return [
        {
          group: input.match(/name="([^"]*)"/)![1],
          checked: /\bchecked=""/.test(input),
          label: text(inner),
        },
      ];
    },
  );
}

/** The inside of the fieldset whose legend is `legend`, or "" if there is none. */
function fieldset(html: string, legend: string): string {
  const pattern = `<fieldset[^>]*><legend[^>]*>${legend}</legend>([\\s\\S]*?)</fieldset>`;
  return html.match(new RegExp(pattern))?.[1] ?? "";
}

/** The options of the select a <label> names, or null if there is no such select. */
function select(html: string, label: string) {
  const forId = html.match(
    new RegExp(`<label for="([^"]*)"[^>]*>${label}</label>`),
  )?.[1];
  if (!forId) return null;
  const inner = html.match(
    new RegExp(`<select[^>]*id="${forId}"[^>]*>([\\s\\S]*?)</select>`),
  )![1];
  return [...inner.matchAll(/<option([^>]*)>([^<]*)<\/option>/g)].map(
    ([, attrs, name]) => ({ name, selected: attrs.includes('selected=""') }),
  );
}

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
