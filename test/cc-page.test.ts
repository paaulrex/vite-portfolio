import { createElement } from "react";
import { describe, expect, it } from "vitest";

import { KIND_NAMES, KINDS } from "../app/cc/search";
import CharacterCreator from "../app/routes/character-creator";
import { seedFromFiles } from "./cc-content";
import { anchors, render, text } from "./render";

const URL = "/projects/character-creator";
const page = () => render(createElement(CharacterCreator), URL);

// In order: the first tests run before the catalog is seeded, the rest after.
describe("character creator page", () => {
  it("says it's a lightweight build and links back to the projects", () => {
    const html = page();
    expect(text(html)).toContain(
      "This is a lightweight build of the actual app, only showcasing the vital parts.",
    );
    expect(anchors(html)[0]).toMatchObject({
      href: "/projects",
      text: "All projects",
    });
  });

  it("shows a loading note in each section until the content arrives", () => {
    const html = page();
    expect(text(html).match(/Loading the content…/g)).toHaveLength(2);
    expect(html).not.toContain('type="search"');
    expect(html).not.toContain("Strict random");
  });

  it("puts the saved characters before the content search", () => {
    const headings = [...page().matchAll(/<h2[^>]*>([^<]*)<\/h2>/g)].map(
      ([, heading]) => heading,
    );
    expect(headings).toEqual(["Saved characters", "Browse the content"]);
  });

  it("shows the search, with a count on every filter, once the content is in", () => {
    const content = seedFromFiles();
    const total = KINDS.reduce((sum, kind) => sum + content[kind].length, 0);
    const shown = text(page());

    expect(shown).not.toContain("Loading the content");
    expect(shown).toContain(`Everything ${total}`);
    for (const kind of KINDS) {
      expect(shown).toContain(
        `${KIND_NAMES[kind].many} ${content[kind].length}`,
      );
    }
    expect(shown).toContain(`${total} results`);
  });

  it("labels the search box for screen readers", () => {
    const input = page().match(/<input[^>]*type="search"[^>]*>/)![0];
    expect(input).toContain('aria-label="Search the content"');
  });

  it("offers both random modes once the content is in", () => {
    const shown = text(page());
    expect(shown).toContain("Pure random");
    expect(shown).toContain("Strict random");
    expect(shown).toContain("Nothing saved yet.");
  });

  it("opens with the first result chosen and shown in full", () => {
    const html = page();
    const first = [...seedFromFiles().races].sort((a, b) =>
      a.name.localeCompare(b.name),
    )[0];

    // The Everything filter and the first result.
    expect(html.match(/aria-pressed="true"/g)).toHaveLength(2);
    expect(html).toMatch(new RegExp(`<h3[^>]*>${first.name}</h3>`));
    expect(text(html)).toContain(first.summary);
  });
});
