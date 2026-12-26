import { existsSync } from "node:fs";
import { createElement } from "react";
import { describe, expect, it } from "vitest";

import { ExternalLink } from "../app/components/external-link";
import { Glyph, type GlyphName } from "../app/components/glyph";
import { SiteFooter, SiteHeader } from "../app/components/site-chrome";
import { PROJECTS } from "../app/projects";
import routes from "../app/routes";
import Home from "../app/routes/home";
import { anchors, render, text } from "./render";

const NEW_TAB = "(opens in a new tab)";

describe("ExternalLink", () => {
  const html = render(
    createElement(ExternalLink, {
      href: "https://example.com",
      children: "Example",
    }),
  );

  it("opens in a new tab without giving that tab access to this one", () => {
    const [link] = anchors(html);
    expect(link).toMatchObject({
      href: "https://example.com",
      target: "_blank",
      rel: "noreferrer",
    });
  });

  it("tells screen readers about the new tab and hides the arrow from them", () => {
    expect(anchors(html)[0].text).toBe(`Example ${NEW_TAB}`);
    expect(html).toMatch(/<svg[^>]*aria-hidden="true"/);
  });
});

describe("site header", () => {
  it("links home, to the projects, and to GitHub and LinkedIn in new tabs", () => {
    const links = anchors(render(createElement(SiteHeader)));
    expect(links.map((l) => l.href)).toEqual([
      "/",
      "/projects",
      "https://github.com/paaulrex",
      "https://www.linkedin.com/in/pauldesilos",
    ]);
    for (const l of links.slice(2)) {
      expect(l, l.href).toMatchObject({ target: "_blank", rel: "noreferrer" });
      expect(l.text).toContain(NEW_TAB);
    }
    for (const l of links.slice(0, 2)) expect(l.target).toBeUndefined();
  });

  it.each(["/projects", "/projects/sokoban", "/projects/steam-sentiment"])(
    "marks Projects as the current section on %s",
    (url) => {
      const projects = anchors(render(createElement(SiteHeader), url)).find(
        (l) => l.href === "/projects",
      );
      expect(projects?.current).toBe("page");
    },
  );

  it("doesn't mark Projects on the home page", () => {
    const projects = anchors(render(createElement(SiteHeader), "/")).find(
      (l) => l.href === "/projects",
    );
    expect(projects?.current).toBeUndefined();
  });
});

describe("site footer", () => {
  it("shows the copyright", () => {
    expect(text(render(createElement(SiteFooter)))).toMatch(
      /^© \d{4} Paul De Silos$/,
    );
  });
});

describe("home page", () => {
  const html = render(createElement(Home));

  it("links to the Projects page", () => {
    expect(anchors(html)).toContainEqual(
      expect.objectContaining({ href: "/projects" }),
    );
  });

  it("leaves the project list to the Projects page", () => {
    const page = text(html);
    for (const p of PROJECTS) expect(page).not.toContain(p.name);
    expect(anchors(html).every((l) => l.href === "/projects")).toBe(true);
  });

  it("hides its decoration from screen readers", () => {
    for (const svg of html.match(/<svg[^>]*>/g) ?? []) {
      expect(svg).toContain('aria-hidden="true"');
    }
  });
});

describe("Glyph", () => {
  const names: GlyphName[] = ["squares", "bars", "rings", "triangle"];

  it.each(names)("draws %s as a decorative icon", (name) => {
    const html = render(createElement(Glyph, { name }));
    expect(html).toMatch(/^<svg[^>]*aria-hidden="true"/);
    expect(html).toMatch(/<(path|rect|circle|line|polyline|polygon)\b/);
  });

  it("draws a different icon for each project", () => {
    const drawn = names.map((name) => render(createElement(Glyph, { name })));
    expect(new Set(drawn).size).toBe(names.length);
  });
});

describe("routes", () => {
  type Meta = { title?: string; name?: string; content?: string }[];
  type Page = { meta: (args: object) => Meta };

  // Loaded when the test runs, not listed with import.meta.glob: Vitest caches
  // that list with this file, so a page added later would read as missing.
  const metaFor = async (file: string) => {
    const path = `../app/${file}`;
    if (!existsSync(new URL(path, import.meta.url))) {
      throw new Error(`routes.ts names a missing file: ${file}`);
    }
    const page: Page = await import(/* @vite-ignore */ path);
    return page.meta({});
  };

  it.each(routes.map((r) => [r.path ?? "/", r.file]))(
    "%s has a title and a description",
    async (_, file) => {
      const meta = await metaFor(file);
      expect(meta.find((m) => m.title)?.title).toBeTruthy();
      expect(
        meta.find((m) => m.name === "description")?.content?.length,
      ).toBeGreaterThan(40);
    },
  );

  it("gives every page its own title", async () => {
    const titles = await Promise.all(
      routes.map(async (r) => (await metaFor(r.file)).find((m) => m.title)),
    );
    expect(new Set(titles.map((t) => t?.title)).size).toBe(routes.length);
  });
});
