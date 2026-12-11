import { createElement } from "react";
import { describe, expect, it } from "vitest";

import { BOTTOM, DATASETS, REPO, TOP, modelName } from "../app/mri/results";
import Mri from "../app/routes/mri";
import { anchors, render, text } from "./render";

describe("MRI page", () => {
  const html = render(createElement(Mri), "/projects/brain-mri");
  const page = text(html);
  const links = anchors(html);

  it("credits the team", () => {
    expect(page).toContain("with Justin L. and Padma P.");
    expect(page).toContain("I built the model and its training pipeline");
  });

  it("charts all 18 models, with a table view", () => {
    expect(html.match(/<li[^>]*tabindex="0"/g)).toHaveLength(18);
    expect(page).toContain("Show as table");
    expect(html.match(/<tr>/g)).toHaveLength(19); // header + 18
  });

  it("shows a card for each of the top 3 and bottom 3, with 6 scans each", () => {
    const cards = [...html.matchAll(/<h4[^>]*>([^<]*)<\/h4>/g)].map(
      (m) => m[1],
    );
    expect(cards).toEqual([...TOP, ...BOTTOM].map(modelName));
    expect(html.match(/alt="MRI scan with(out)? a tumor"/g)).toHaveLength(36);
  });

  it("explains the SHA-256 duplicate check and the retraining", () => {
    expect(page).toContain("SHA-256");
    expect(page).toContain("248 of the 253 evaluation scans");
    expect(page).toContain("443 renamed, byte-for-byte copies");
    expect(page).toMatch(/all 18 models were retrained|retrained all 18/);
  });

  it("links the code and both datasets in new tabs", () => {
    for (const href of [REPO, DATASETS.train, DATASETS.eval]) {
      expect(
        links.find((l) => l.href === href),
        href,
      ).toMatchObject({ target: "_blank", rel: "noreferrer" });
    }
  });

  it("starts the demo with a load button and the disclaimer", () => {
    expect(page).toContain("Load the model (13 MB)");
    expect(page).toContain("not a medical device");
  });

  it("links back to the Projects page", () => {
    expect(links[0]).toMatchObject({ href: "/projects", text: "All projects" });
  });
});
