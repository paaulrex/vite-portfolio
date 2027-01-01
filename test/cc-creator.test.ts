import { createElement } from "react";
import { describe, expect, it } from "vitest";

import { createDraft, STEPS, type Character } from "../app/cc/character";
import { Creator } from "../app/cc/creator";
import {
  completeStep,
  isStepApplicable,
  setClass,
  setName,
} from "../app/cc/progress";
import { strictRandom } from "../app/cc/random";
import { lineage } from "../app/cc/saved-characters";
import { seedFromFiles, seeded } from "./cc-content";
import { render, text } from "./render";

seedFromFiles();

const creator = (start?: Character) =>
  render(createElement(Creator, { start }));

type Step = {
  name: string;
  current: boolean;
  disabled: boolean;
  done: boolean;
};

/** The step buttons along the top, in order. */
function steps(html: string): Step[] {
  const list = html.match(
    /<ol[^>]*aria-label="Steps"[^>]*>([\s\S]*?)<\/ol>/,
  )![1];
  return [...list.matchAll(/<button([^>]*)>([\s\S]*?)<\/button>/g)].map(
    ([, attrs, inner]) => ({
      name: text(inner).replace(/^\d+ /, "").replace(" (done)", ""),
      current: attrs.includes('aria-current="step"'),
      disabled: /\bdisabled=""/.test(attrs),
      done: text(inner).endsWith("(done)"),
    }),
  );
}

/** The attributes of the button whose text is `name`, or undefined. */
function button(html: string, name: string): string | undefined {
  return [...html.matchAll(/<button([^>]*)>([\s\S]*?)<\/button>/g)].find(
    ([, , inner]) => text(inner) === name,
  )?.[1];
}

const enabled = (attrs: string | undefined) =>
  attrs !== undefined && !/\bdisabled=""/.test(attrs);

const heading = (html: string) =>
  text(html.match(/<h3[^>]*>([\s\S]*?)<\/h3>/)![1]);

const tank = strictRandom("Tank", seeded(1));
const applicable = (c: Character) =>
  STEPS.filter(({ id }) => isStepApplicable(id, c));

describe("creator", () => {
  it("starts a new character on the Name step, with the rest locked", () => {
    const html = creator();
    expect(text(html)).toContain("New character Level 1");
    expect(heading(html)).toBe("Name");
    expect(steps(html)).toEqual(
      [
        "Name",
        "Race",
        "Class",
        "Background",
        "Equipment",
        "Attributes",
        "Skills",
      ].map((name, i) => ({
        name,
        current: i === 0,
        disabled: i > 0,
        done: false,
      })),
    );
    expect(enabled(button(html, "Back"))).toBe(false);
    expect(enabled(button(html, "Continue"))).toBe(false);
    // Nothing is saved yet, so there's nothing to start over from.
    expect(button(html, "New character")).toBeUndefined();
  });

  it("adds the Spells step once the character can cast", () => {
    const caster = strictRandom("Caster", seeded(1));
    expect(steps(creator(caster)).at(-1)?.name).toBe("Spells");

    const warden = setClass(setName(createDraft(), "Ash"), "warden");
    expect(steps(creator(warden)).map((s) => s.name)).not.toContain("Spells");
  });

  it("picks a saved character up where it left off", () => {
    const partway = {
      ...tank,
      completedSteps: [...STEPS.slice(0, 3).map((s) => s.id)],
    };
    const html = creator(partway);
    expect(text(html)).toContain(`${tank.name} ${lineage(tank)}`);
    expect(heading(html)).toBe("Background");

    const shown = steps(html);
    expect(shown.find((s) => s.current)?.name).toBe("Background");
    expect(shown.slice(0, 3).every((s) => s.done && !s.disabled)).toBe(true);
    expect(shown[3]).toMatchObject({ done: false, disabled: false });
    expect(shown.slice(4).every((s) => s.disabled)).toBe(true);

    expect(enabled(button(html, "Back"))).toBe(true);
    expect(enabled(button(html, "Continue"))).toBe(true);
  });

  it("opens a finished character on its name, with every step done and open", () => {
    const html = creator(tank);
    expect(heading(html)).toBe("Name");
    const shown = steps(html);
    expect(shown.map((s) => s.name)).toEqual(
      applicable(tank).map((s) => s.label),
    );
    expect(shown.every((s) => s.done && !s.disabled)).toBe(true);
    expect(enabled(button(html, "Continue"))).toBe(true);
  });

  it("says Finish on the last step", () => {
    for (const c of [tank, strictRandom("Caster", seeded(2))]) {
      const last = applicable(c).at(-1)!;
      const html = creator({
        ...c,
        completedSteps: c.completedSteps.filter((id) => id !== last.id),
      });
      expect(heading(html)).toBe(last.label);
      expect(enabled(button(html, "Finish"))).toBe(true);
      expect(button(html, "Continue")).toBeUndefined();
    }
  });

  it("opens the last three steps on their own panels", () => {
    const caster = strictRandom("Caster", seeded(2));
    const panels = {
      attributes: "Method",
      skills: "Skill bonuses",
      spells: "Cantrips",
    };
    for (const [step, mark] of Object.entries(panels)) {
      const html = creator({
        ...caster,
        completedSteps: caster.completedSteps.filter((id) => id !== step),
      });
      expect(heading(html)).toBe(STEPS.find((s) => s.id === step)?.label);
      expect(text(html)).toContain(mark);
      expect(text(html)).not.toContain("next update");
    }
  });

  it("keeps Continue off until the step is done", () => {
    const named = completeStep(setName(createDraft(), "Ash"), "name");
    const html = creator(named);
    expect(heading(html)).toBe("Race");
    expect(enabled(button(html, "Continue"))).toBe(false);
    expect(enabled(button(html, "Back"))).toBe(true);
  });

  it("names the step panel by its heading, which can take focus", () => {
    const html = creator();
    const h3 = html.match(/<h3([^>]*)>/)![1];
    const id = h3.match(/id="([^"]*)"/)![1];
    expect(h3).toContain('tabindex="-1"');
    const sections = html.match(/<section[^>]*>/g) ?? [];
    expect(
      sections.some((tag) => tag.includes(`aria-labelledby="${id}"`)),
    ).toBe(true);
    expect(html).toContain('role="status"');
  });
});
