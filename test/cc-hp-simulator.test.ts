import { createElement } from "react";
import { describe, expect, it } from "vitest";

import { getClass, getRace } from "../app/cc/catalog";
import { createDraft, type Character } from "../app/cc/character";
import {
  apply,
  changeTemp,
  freshSim,
  HpSimulator,
  HpSimulators,
  points,
  rollAmount,
  spendDie,
  switchMode,
  typeAmount,
  undoLast,
  type Sim,
} from "../app/cc/hp-simulator";
import { setName } from "../app/cc/progress";
import { strictRandom } from "../app/cc/random";
import { derived } from "../app/cc/sheets";
import { seedFromFiles, seeded } from "./cc-content";
import { pressable, pressableText } from "./cc-html";
import { render, text } from "./render";

seedFromFiles();

/** A level 1 Warden with CON 14: d10 + 2, so 12 hit points and one hit die. */
const FRESH = freshSim(12, 1);

const typed = (amount: string, sim: Sim = FRESH) => typeAmount(sim, amount);
const labels = (sim: Sim) => sim.session.log.map((entry) => entry.label);

describe("simulator steps", () => {
  it("starts at full, with every hit die and nothing typed", () => {
    expect(FRESH).toEqual({
      session: {
        state: { max: 12, current: 12, temp: 0, hitDiceLeft: 1 },
        log: [],
      },
      mode: "damage",
      amount: "",
      rolled: null,
    });
  });

  it("only takes a whole number above 0", () => {
    for (const amount of ["", "0", "-3", "2.5", "abc"]) {
      expect(points(typed(amount))).toBeNull();
    }
    expect(points(typed("5"))).toBe(5);
  });

  it("does nothing with an amount it won't take", () => {
    for (const amount of ["", "0", "2.5"]) {
      const sim = typed(amount);
      expect(apply(sim)).toBe(sim);
    }
  });

  it("takes the damage, logs it, and clears the amount", () => {
    const sim = apply(typed("5"));
    expect(sim.session.state.current).toBe(7);
    expect(labels(sim)).toEqual(["Took 5"]);
    expect(sim.amount).toBe("");
  });

  it("notes a rolled die in the log", () => {
    const sim = apply(rollAmount(FRESH, 6, 4));
    expect(sim.session.state.current).toBe(8);
    expect(labels(sim)).toEqual(["Took 4 · d6 [4]"]);
    expect(sim.rolled).toBeNull();
  });

  it("forgets the roll once the amount is typed over", () => {
    const sim = typed("3", rollAmount(FRESH, 6, 4));
    expect(sim.rolled).toBeNull();
    expect(labels(apply(sim))).toEqual(["Took 3"]);
  });

  it("starts the amount again on switching to healing", () => {
    expect(switchMode(rollAmount(FRESH, 6, 4), "heal")).toMatchObject({
      mode: "heal",
      amount: "",
      rolled: null,
    });
  });

  it("heals up to the maximum, never past it", () => {
    const hurt = switchMode(apply(typed("8")), "heal");
    const sim = apply(typed("20", hurt));
    expect(sim.session.state.current).toBe(12);
    expect(labels(sim)).toEqual(["Healed 20", "Took 8"]);
  });

  it("doesn't log healing that changed nothing", () => {
    const sim = apply(typed("5", switchMode(FRESH, "heal")));
    expect(sim.session.log).toEqual([]);
    expect(sim.amount).toBe("");
  });

  it("spends a hit die for the roll plus CON, and only while one is left", () => {
    const sim = spendDie(apply(typed("10")), 10, 6, 2);
    expect(sim.session.state).toMatchObject({ current: 10, hitDiceLeft: 0 });
    expect(labels(sim)[0]).toBe("Hit die d10 [6] +2");
    expect(spendDie(sim, 10, 6, 2)).toEqual(sim);
  });

  it("adds and removes temporary hit points one at a time", () => {
    const up = changeTemp(changeTemp(FRESH, 1), 1);
    expect(up.session.state.temp).toBe(2);

    const down = changeTemp(up, -1);
    expect(down.session.state.temp).toBe(1);
    expect(labels(down)).toEqual(["Temp HP −1", "Temp HP +1", "Temp HP +1"]);

    expect(changeTemp(FRESH, -1).session.log).toEqual([]);
  });

  it("undoes the newest step first", () => {
    const sim = apply(typed("4", apply(typed("3"))));

    const once = undoLast(sim);
    expect(once.session.state.current).toBe(9);
    expect(labels(once)).toEqual(["Took 3"]);

    const twice = undoLast(once);
    expect(twice.session).toEqual(FRESH.session);
    expect(undoLast(twice)).toEqual(twice);
  });
});

/** A Windkin Vanguard with CON +3: d12 + 3, so 15 hit points and one hit die. */
const brakka = setName(strictRandom("Tank", seeded(1)), "Brakka");
/** A Minstrel: d8 + 3, so 11 hit points. */
const iselde = setName(strictRandom("Caster", seeded(2)), "Iselde");

const FULL = freshSim(15, 1);

const show = (start?: Partial<Sim>) =>
  render(createElement(HpSimulator, { character: brakka, start }));

/** The inside of the element with this tag and aria-label. */
function part(html: string, tag: string, label: string): string {
  return html.match(
    new RegExp(`<${tag}[^>]*aria-label="${label}"[^>]*>([\\s\\S]*?)</${tag}>`),
  )![1];
}

const meter = (html: string) => text(part(html, "section", "Hit points"));
const log = (html: string) => text(part(html, "aside", "This session"));
const entries = (html: string) =>
  [
    ...part(html, "aside", "This session").matchAll(/<li>([\s\S]*?)<\/li>/g),
  ].map(([, entry]) => text(entry));
const preview = (html: string) =>
  text(html.match(/<p class="[^"]*preview[^"]*">([\s\S]*?)<\/p>/)![1]);
const bar = (html: string) => html.match(/style="width:(\d+)%"/)![1];
const label = (html: string) =>
  text(html.match(/<label[^>]*>([^<]*)<\/label>/)![1]);

/** The text of the form's submit button, and whether it can be pressed. */
function submit(html: string) {
  const [, attrs, inner] = html.match(
    /<button type="submit"([^>]*)>([\s\S]*?)<\/button>/,
  )!;
  return { text: text(inner), enabled: !/\bdisabled=""/.test(attrs) };
}

/** The Take damage and Heal buttons, and which is pressed. */
const modes = (html: string) =>
  [
    ...html.matchAll(
      /<button[^>]*aria-pressed="(\w+)"[^>]*>([^<]*)<\/button>/g,
    ),
  ].map(([, pressed, name]) => [name, pressed === "true"]);

describe("simulator", () => {
  it("opens at full, with the maximum the sheet works out and every hit die", () => {
    const html = show();
    expect(derived(brakka).hitPoints).toBe(15);
    expect(meter(html)).toBe(
      "Hit points Hit dice 1 / 1 · d12 15 / 15 Temp HP 0",
    );
    expect(bar(html)).toBe("100");
    expect(text(html)).toContain("Always starts at full · 15 / 15");
    expect(html).not.toContain('role="status"');
  });

  it("starts with nothing to undo, reset, or take away", () => {
    const html = show();
    expect(log(html)).toContain("This session Undo last Nothing yet.");
    expect(pressableText(html, "Undo last")).toBe(false);
    expect(pressableText(html, "Reset to full")).toBe(false);
    expect(pressable(html, "Remove a temporary hit point")).toBe(false);
    expect(pressable(html, "Add a temporary hit point")).toBe(true);
  });

  it("starts on taking damage, with the dice the DM can call", () => {
    const html = show();
    expect(modes(html)).toEqual([
      ["Take damage", true],
      ["Heal", false],
    ]);
    expect(label(html)).toBe("Damage taken");
    for (const die of ["d4", "d6", "d8", "d10", "d12"]) {
      expect(pressableText(html, die)).toBe(true);
    }
    expect(submit(html)).toEqual({ text: "Take damage", enabled: false });
    expect(preview(html)).toBe("");
  });

  it("previews the damage before it's taken", () => {
    const html = show(typed("5", FULL));
    expect(preview(html)).toBe("HP 15 → 10");
    expect(submit(html)).toEqual({ text: "Take 5 damage", enabled: true });
    expect(meter(html)).toContain("15 / 15");
  });

  it("previews temporary hit points soaking the damage first", () => {
    const soak = changeTemp(changeTemp(changeTemp(FULL, 1), 1), 1);
    const html = show(typed("5", soak));
    expect(meter(html)).toContain("Temp HP 3");
    expect(preview(html)).toBe("HP 15 → 13 · temp 3 → 0");
    expect(pressable(html, "Remove a temporary hit point")).toBe(true);
  });

  it("won't take an amount that isn't a whole number above 0", () => {
    for (const amount of ["0", "2.5"]) {
      const html = show(typed(amount, FULL));
      expect(submit(html)).toEqual({ text: "Take damage", enabled: false });
      expect(preview(html)).toBe("");
    }
  });

  it("fills in the amount from a die the DM called, and says what it rolled", () => {
    const html = show(rollAmount(FULL, 6, 4));
    expect(html).toMatch(/<input[^>]*type="number"[^>]*value="4"/);
    expect(text(html)).toContain("d12 rolled d6 [4]");
  });

  it("logs each step newest first, so either can be undone or reset", () => {
    const html = show(apply(typed("4", apply(typed("3", FULL)))));
    expect(entries(html)).toEqual(["−4 Took 4 12 → 8", "−3 Took 3 15 → 12"]);
    expect(meter(html)).toContain("8 / 15");
    expect(bar(html)).toBe("53");
    expect(pressableText(html, "Undo last")).toBe(true);
    expect(pressableText(html, "Reset to full")).toBe(true);
  });

  it("logs a heal as a gain, and a temporary hit point as no change", () => {
    const hurt = switchMode(apply(typed("6", FULL)), "heal");
    const html = show(changeTemp(apply(typed("2", hurt)), 1));
    expect(entries(html)).toEqual([
      "— Temp HP +1 11 → 11",
      "+2 Healed 2 9 → 11",
      "−6 Took 6 15 → 9",
    ]);
  });

  it("says what happens at 0 hit points", () => {
    const html = show(apply(typed("50", FULL)));
    expect(meter(html)).toContain(
      "0 / 15 Temp HP 0 At 0 hit points the character falls unconscious. Death saves aren’t simulated.",
    );
    expect(html).toContain('role="status"');
    expect(bar(html)).toBe("0");
  });

  it("switches to healing, with a hit die to spend on a short rest", () => {
    const html = show(switchMode(apply(typed("8", FULL)), "heal"));
    expect(modes(html)).toEqual([
      ["Take damage", false],
      ["Heal", true],
    ]);
    expect(label(html)).toBe("Healing received");
    expect(text(html)).not.toContain("Or roll what the DM called");
    expect(text(html)).toContain(
      "Spend a hit die · short rest d12 +3 CON · 1 of 1 left Roll d12",
    );
    expect(pressableText(html, "Roll d12")).toBe(true);
  });

  it("previews healing, capped at the maximum", () => {
    const hurt = switchMode(apply(typed("8", FULL)), "heal");
    const html = show(typed("20", hurt));
    expect(preview(html)).toBe("HP 7 → 15 · never above 15");
    expect(submit(html)).toEqual({ text: "Heal 20", enabled: true });
  });

  it("won't spend a hit die at full hit points, or with none left", () => {
    expect(pressableText(show(switchMode(FULL, "heal")), "Roll d12")).toBe(
      false,
    );

    const spent = spendDie(apply(typed("8", FULL)), 12, 1, 3);
    const html = show(switchMode(spent, "heal"));
    expect(meter(html)).toContain("Hit dice 0 / 1 · d12 11 / 15");
    expect(text(html)).toContain("0 of 1 left");
    expect(pressableText(html, "Roll d12")).toBe(false);
  });
});

const pick = (characters: Character[]) =>
  render(createElement(HpSimulators, { characters }));

const lineage = (c: Character) =>
  `${c.name}, ${getRace(c.raceId)?.name} ${getClass(c.classId)?.name}`;

describe("picking a character", () => {
  it("asks for a finished character when there isn't one", () => {
    const html = pick([createDraft()]);
    expect(text(html)).toBe(
      "No finished characters yet. Finish one in the creator, or roll a random one above.",
    );
    expect(html).not.toContain("<select");
  });

  it("offers the finished characters newest first, and opens on the newest", () => {
    const html = pick([brakka, createDraft(), iselde]);
    const options = [
      ...html.matchAll(/<option([^>]*)>([\s\S]*?)<\/option>/g),
    ].map(([, attrs, name]) => [text(name), attrs.includes('selected=""')]);
    expect(options).toEqual([
      [lineage(iselde), true],
      [lineage(brakka), false],
    ]);
    expect(meter(html)).toContain("d8 11 / 11");
  });
});
