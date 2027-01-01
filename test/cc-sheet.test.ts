import { createElement } from "react";
import { describe, expect, it } from "vitest";

import { ABILITIES, formatModifier } from "../app/cc/abilities";
import {
  getBg,
  getClass,
  getEquipment,
  getFeat,
  getRace,
  getSpell,
  spellLists,
} from "../app/cc/catalog";
import { createDraft, type Character } from "../app/cc/character";
import { armorTraining, weaponTraining } from "../app/cc/content-detail";
import { isComplete, setName } from "../app/cc/progress";
import { pureRandom, strictRandom } from "../app/cc/random";
import { CharacterSheet, Pager, Sheets } from "../app/cc/sheet";
import {
  abilityRows,
  attackRows,
  derived,
  ownedItemIds,
  skillRows,
  spellDerived,
} from "../app/cc/sheets";
import { andList } from "../app/cc/steps";
import { seedFromFiles, seeded } from "./cc-content";
import { pressableText } from "./cc-html";
import { render, text } from "./render";

seedFromFiles();

const sheet = (character: Character, page?: number) =>
  render(createElement(CharacterSheet, { character, page }));
const sheets = (characters: Character[]) =>
  render(createElement(Sheets, { characters }));

const NAMES = {
  STR: "Strength",
  DEX: "Dexterity",
  CON: "Constitution",
  INT: "Intelligence",
  WIS: "Wisdom",
  CHA: "Charisma",
};
const signed = (n: number | undefined) =>
  n === undefined ? "" : formatModifier(n);

/** A Windkin Vanguard with the Soldier background. */
const tank = setName(strictRandom("Tank", seeded(1)), "Brakka");
/** A Minstrel with the Hermit background, so two spell lists. */
const caster = setName(strictRandom("Caster", seeded(2)), "Iselde");

/** The first seed whose finished pure random character passes `test`. */
function finishedWhere(test: (c: Character) => boolean): Character {
  for (let seed = 1; seed < 2000; seed++) {
    const c = pureRandom(seeded(seed));
    if (isComplete(c) && test(c)) return c;
  }
  throw new Error("No seed gave such a character");
}

const PAGES = ["Character", "Appearance and backstory", "Spells"];

/** One page of the sheet, by its label, or null if there's no such page. */
function page(html: string, label: string): string | null {
  const m = html.match(
    new RegExp(
      `<article[^>]*aria-label="${label}"[^>]*>([\\s\\S]*?)</article>`,
    ),
  );
  return m ? m[1] : null;
}

/** What's in the box captioned `caption`: its body, nested divs and all. */
function box(html: string, caption: string): string {
  const at = html.indexOf(`>${caption.replace("&", "&amp;")}</h4>`);
  if (at === -1) throw new Error(`No box captioned ${caption}`);
  const open = html.indexOf("<div", at);
  let depth = 0;
  for (const m of html.slice(open).matchAll(/<(\/?)div\b[^>]*>/g)) {
    depth += m[1] ? -1 : 1;
    if (depth === 0) return html.slice(open, open + m.index + m[0].length);
  }
  throw new Error(`The ${caption} box never closes`);
}

const count = (html: string, pattern: RegExp) =>
  html.match(pattern)?.length ?? 0;

describe("sheet panel", () => {
  it("says so when no character is finished", () => {
    for (const list of [[], [createDraft(), setName(createDraft(), "Ash")]]) {
      const html = sheets(list);
      expect(text(html)).toBe(
        "No finished characters yet. Finish one in the creator, or roll a random one above.",
      );
      expect(html).not.toContain("<select");
    }
  });

  it("offers the finished characters, newest first, and shows the newest", () => {
    const html = sheets([tank, createDraft(), caster]);
    const options = [...html.matchAll(/<option[^>]*>([\s\S]*?)<\/option>/g)];
    expect(options.map(([, label]) => text(label))).toEqual([
      `Iselde, ${getRace(caster.raceId)!.name} Minstrel`,
      `Brakka, ${getRace(tank.raceId)!.name} Vanguard`,
    ]);
    expect(options[0][0]).toContain("selected");
    expect(html).toContain('aria-label="Iselde’s sheet"');
    expect(html).toMatch(/<h3[^>]*>Iselde<\/h3>/);
    expect(pressableText(html, "Print or save as PDF")).toBe(true);
  });

  it("opens on the first page, in a carousel named for the character", () => {
    const html = sheets([tank]);
    expect(html).toMatch(
      /role="region" aria-roledescription="carousel" aria-label="Brakka’s sheet"/,
    );
    expect(text(html)).toContain("Previous Page 1 of 3 · Character Next");
    expect(pressableText(html, "Previous")).toBe(false);
    expect(pressableText(html, "Next")).toBe(true);
    expect(html).toContain('style="--page:0"');
  });
});

describe("pager", () => {
  const pager = (page: number) =>
    render(createElement(Pager, { page, onMove: () => {} }));

  it("names the page showing, and turns each button off at its end", () => {
    PAGES.forEach((label, i) => {
      const html = pager(i);
      expect(text(html)).toBe(`Previous Page ${i + 1} of 3 · ${label} Next`);
      expect(html).toMatch(/<p[^>]*aria-live="polite"/);
      expect(pressableText(html, "Previous")).toBe(i > 0);
      expect(pressableText(html, "Next")).toBe(i < 2);
    });
  });
});

describe("sheet pages", () => {
  it("has three pages, and only the one showing can be reached", () => {
    for (const c of [tank, caster]) {
      for (const shown of [0, 1, 2]) {
        const html = sheet(c, shown);
        expect(html).toContain(`style="--page:${shown}"`);
        const articles = [...html.matchAll(/<article([^>]*)>/g)].map(
          ([, attrs]) => attrs,
        );
        expect(
          articles.map((a) => a.match(/aria-label="([^"]*)"/)![1]),
        ).toEqual(PAGES);
        articles.forEach((attrs, i) =>
          expect(/\binert=""/.test(attrs)).toBe(i !== shown),
        );
      }
    }
  });

  it("leaves the looks and backstory page blank, apart from the name", () => {
    expect(text(page(sheet(tank), "Appearance and backstory")!)).toBe(
      "Brakka Character name Age Height Weight Eyes Skin Hair Character appearance Allies & organizations Name Symbol Character backstory Additional features & traits Treasure",
    );
  });
});

describe("character sheet", () => {
  it("fills in the header, and leaves the player's name to write in", () => {
    const shown = text(page(sheet(tank), "Character")!);
    const d = derived(tank);
    expect(shown).toContain(
      `Brakka Character name Vanguard 1 Class & level Soldier Background Tank Role ${getRace(tank.raceId)!.name} Race ${d.size} Size Player name`,
    );
  });

  it("shows each ability's modifier above its score", () => {
    const html = sheet(caster);
    const list = html.match(
      /<ul[^>]*aria-label="Ability scores"[^>]*>([\s\S]*?)<\/ul>/,
    )![1];
    expect(text(list)).toBe(
      abilityRows(caster)
        .map((r) => `${NAMES[r.ability]} ${signed(r.modifier)} ${r.total}`)
        .join(" "),
    );
  });

  it("marks proficient saves and skills, and shows expertise apart", () => {
    const expert = finishedWhere((c) => c.expertiseIds.length > 0);
    const html = sheet(expert);
    const d = derived(expert);
    const rows = skillRows(expert);

    const saves = box(html, "Saving throws");
    expect(text(saves)).toBe(
      d.savingThrows
        .map((s) => `${formatModifier(s.modifier)} ${NAMES[s.ability]}`)
        .join(" "),
    );
    expect(count(saves, /aria-label="Proficient"/g)).toBe(
      getClass(expert.classId)!.savingThrows.length,
    );

    const skills = box(html, "Skills");
    for (const row of rows) {
      const abbr = row.ability[0] + row.ability.slice(1).toLowerCase();
      expect(text(skills)).toContain(
        `${signed(row.bonus)} ${row.name} (${abbr})`,
      );
    }
    const experts = rows.filter((r) => r.source?.expert).length;
    expect(experts).toBeGreaterThan(0);
    expect(count(skills, /role="img" aria-label="Expertise"/g)).toBe(experts);
    expect(count(skills, /role="img" aria-label="Proficient"/g)).toBe(
      rows.filter((r) => r.source && !r.source.expert).length,
    );
  });

  it("works out armor class, initiative, speed, and hit points", () => {
    const shown = text(sheet(tank));
    const d = derived(tank);
    expect(shown).toContain(
      `${d.armorClass} Armor class ${signed(d.initiative)} Initiative ${d.speed} Speed (ft)`,
    );
    expect(shown).toContain(`Hit point maximum ${d.hitPoints}`);
    expect(shown).toContain(`Total 1d${getClass(tank.classId)!.hitDie}`);
    expect(shown).toContain(`${d.passivePerception} Passive Perception`);
  });

  it("lists every weapon and damaging cantrip, then blank lines to write on", () => {
    for (const c of [tank, caster]) {
      const table = box(sheet(c), "Attacks & spellcasting");
      const rows = [...table.matchAll(/<tr[^>]*>([\s\S]*?)<\/tr>/g)]
        .slice(1)
        .map(([, row]) => text(row));
      const attacks = attackRows(c);
      expect(rows).toHaveLength(Math.max(4, attacks.length));
      attacks.forEach((a, i) =>
        expect(rows[i]).toBe(`${a.name} ${a.bonus} ${a.damage}`),
      );
      expect(rows.slice(attacks.length).every((row) => row === "")).toBe(true);
    }
  });

  it("splits the purse into coins, and merges repeated items", () => {
    const rich = { ...tank, walletCp: 6534 };
    const equipment = box(sheet(rich), "Equipment");
    expect(text(equipment)).toMatch(/^GP 65 SP 3 CP 4 /);

    const counts = new Map<string, number>();
    for (const id of ownedItemIds(rich)) {
      const name = getEquipment(id)!.name;
      counts.set(name, (counts.get(name) ?? 0) + 1);
    }
    expect([...counts.values()].some((n) => n > 1)).toBe(true);
    const items = [...equipment.matchAll(/<li>([^<]*)<\/li>/g)].map(
      ([, item]) => text(item),
    );
    expect(items).toEqual(
      [...counts].map(([name, n]) => (n > 1 ? `${name} ×${n}` : name)),
    );
  });

  it("spells out the armor, weapons, and tools the character can use", () => {
    const cls = getClass(tank.classId)!;
    const tool = getEquipment(tank.toolChoiceId!)!;
    expect(text(box(sheet(tank), "Proficiencies"))).toBe(
      `Armor. ${armorTraining(cls.proficiencies.armor)} Weapons. ${weaponTraining(cls.proficiencies.weapons)} Tools. ${tool.name}`,
    );
  });

  it("describes the race's traits, the features reached so far, and the feat", () => {
    const warden = finishedWhere(
      (c) => c.classId === "warden" && c.fightingStyleId !== null,
    );
    const race = getRace(warden.raceId)!;
    const cls = getClass(warden.classId)!;
    const bg = getBg(warden.backgroundId)!;
    const style = cls.fightingStyles.find(
      (s) => s.id === warden.fightingStyleId,
    )!;
    const shown = text(box(sheet(warden), "Features & traits"));

    for (const trait of race.traits) {
      expect(shown).toContain(`${trait.name} ${race.name} ${trait.desc}`);
    }
    for (const f of cls.features) {
      if (f.name === "Fighting Style") continue;
      if (f.level <= 1) expect(shown).toContain(`${f.name} Warden`);
      else expect(shown).not.toContain(f.name);
    }
    expect(shown).toContain(
      `Fighting Style: ${style.name} Warden ${style.note}`,
    );
    expect(shown).not.toContain("Choose one fighting style");
    expect(shown).toContain(`${getFeat(bg.featId)!.name} ${bg.name}`);
  });

  it("gives a character with no spells a blank spells page", () => {
    expect(tank.spellIds).toEqual([]);
    const spells = page(sheet(tank), "Spells")!;
    expect(text(spells)).toBe(
      "Spell list Spellcasting ability Spell save DC Spell attack bonus Cantrips 1st-level spells",
    );
    expect(spells).not.toContain("<li");
  });

  it("gives a caster a page of spells, cantrips first", () => {
    const spells = page(sheet(caster), "Spells")!;
    const magic = spellDerived(caster);
    const lists = spellLists(
      getClass(caster.classId),
      getBg(caster.backgroundId),
    ).map((id) => getClass(id)!.name);

    expect(text(spells)).toMatch(
      new RegExp(
        `^${andList(lists)} Spell lists ${NAMES[magic.ability!]} Spellcasting ability ${magic.saveDC} Spell save DC \\${signed(magic.attackBonus)} Spell attack bonus ${magic.slots} 1st-level slots Cantrips `,
      ),
    );
    expect(count(spells, /<span><\/span>/g)).toBe(magic.slots);

    const picked = caster.spellIds.map((id) => getSpell(id)!);
    const cards = [...spells.matchAll(/<li[^>]*>([\s\S]*?)<\/li>/g)]
      .map(([, card]) => text(card))
      .filter((card) => picked.some((s) => card.startsWith(s.name)));
    const order = [...picked].sort((a, b) => a.level - b.level);
    expect(
      cards.map((card) => picked.find((s) => card.startsWith(`${s.name} `))!),
    ).toEqual(order);
    const between = text(spells).split("1st-level spells");
    for (const spell of picked) {
      expect(between[spell.level]).toContain(spell.name);
    }

    const first = order[0];
    expect(cards[0]).toContain(
      `${first.name} ${first.school} cantrip · ${first.castingTime} · ${first.range}`,
    );
  });

  it("shows no slots when every spell comes from the background", () => {
    const initiate = finishedWhere(
      (c) =>
        getClass(c.classId)!.casterType === "NONE" && c.spellIds.length > 0,
    );
    const spells = text(page(sheet(initiate), "Spells")!);
    expect(spells).toContain("Spell list");
    expect(spells).not.toContain("1st-level slots");
  });

  it("gives every ability a row, even before scores are set", () => {
    const blank = setName(createDraft(), "Nobody");
    const shown = text(sheet(blank));
    for (const ability of ABILITIES) expect(shown).toContain(NAMES[ability]);
    for (const label of PAGES) expect(page(sheet(blank), label)).not.toBeNull();
  });
});
