import { createElement } from "react";
import { describe, expect, it } from "vitest";

import { PROJECTS } from "../app/projects";
import routes from "../app/routes";
import Projects from "../app/routes/projects";
import { anchors, render, text } from "./render";

const PATHS = routes.map((r) => `/${r.path ?? ""}`);

describe("project list", () => {
  it("has four projects with distinct names", () => {
    expect(PROJECTS).toHaveLength(4);
    expect(new Set(PROJECTS.map((p) => p.name)).size).toBe(4);
  });

  it("links each project with a page to a real route", () => {
    for (const p of PROJECTS.filter((p) => p.to)) {
      expect(PATHS, p.name).toContain(p.to);
    }
  });

  it("lists every project page", () => {
    const pages = PATHS.filter((path) => path.startsWith("/projects/"));
    expect(
      PROJECTS.map((p) => p.to)
        .filter(Boolean)
        .sort(),
    ).toEqual(pages.sort());
  });

  it("links code only to Paul's GitHub, or to the Forge team's", () => {
    for (const p of PROJECTS.filter((p) => p.repo)) {
      expect(p.repo, p.name).toMatch(
        /^https:\/\/github\.com\/(paaulrex\/[\w.-]+|Adventurer-s-Forge)$/,
      );
    }
  });

  it("gives each project a different icon, at least one tag, and a full-sentence summary", () => {
    expect(new Set(PROJECTS.map((p) => p.glyph)).size).toBe(4);
    for (const p of PROJECTS) {
      expect(p.tags.length, p.name).toBeGreaterThan(0);
      expect(new Set(p.tags).size, `${p.name} repeats a tag`).toBe(
        p.tags.length,
      );
      expect(p.summary, p.name).toMatch(/^[A-Z].*\.$/);
    }
  });
});

describe("Projects page", () => {
  const html = render(createElement(Projects), "/projects");
  const page = text(html);
  const links = anchors(html);

  it("shows every project with its course and summary", () => {
    for (const p of PROJECTS) {
      expect(page).toContain(p.name);
      expect(page).toContain(p.course);
      expect(page).toContain(p.summary);
    }
  });

  it("links to each finished project's page and its demo", () => {
    for (const p of PROJECTS.filter((p) => p.to)) {
      const toPage = links.filter((l) => l.href === p.to);
      expect(
        toPage.map((l) => l.text),
        p.name,
      ).toEqual([p.name, "Open the demo"]);
    }
  });

  it("marks the rest as coming soon", () => {
    const soon = PROJECTS.filter((p) => !p.to).length;
    expect(page.match(/Coming soon/g) ?? []).toHaveLength(soon);
  });

  it("opens code links in a new tab", () => {
    for (const p of PROJECTS.filter((p) => p.repo)) {
      expect(
        links.find((l) => l.href === p.repo),
        p.name,
      ).toMatchObject({
        text: "Code (opens in a new tab)",
        target: "_blank",
        rel: "noreferrer",
      });
    }
  });

  it("says whether each project was a team or solo project", () => {
    const team = PROJECTS.filter((p) => p.team).length;
    expect(page.match(/Team project/g) ?? []).toHaveLength(team);
    expect(page.match(/Solo project/g) ?? []).toHaveLength(
      PROJECTS.length - team,
    );
  });
});
