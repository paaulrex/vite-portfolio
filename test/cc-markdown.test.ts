import { createElement } from "react";
import { describe, expect, it } from "vitest";

import { Markdown, parseMarkdown, TableView } from "../app/cc/markdown";
import { render, text } from "./render";

const html = (source: string) => render(createElement(Markdown, { source }));

describe("parseMarkdown", () => {
  it("splits paragraphs on blank lines and joins wrapped lines", () => {
    expect(parseMarkdown("One\ntwo.\n\n  Three.  ")).toEqual([
      { kind: "p", text: "One two." },
      { kind: "p", text: "Three." },
    ]);
  });

  it("reads bullets, with a wrapped line continuing its item", () => {
    expect(parseMarkdown("- First\n  goes on\n* Second")).toEqual([
      { kind: "ul", items: ["First goes on", "Second"] },
    ]);
  });

  it("reads pipe tables, trimming cells and dropping the divider row", () => {
    expect(
      parseMarkdown(
        "| Potion |  Rarity |\n| --- | :---: |\n|Mending| Common |",
      ),
    ).toEqual([
      {
        kind: "table",
        rows: [
          ["Potion", "Rarity"],
          ["Mending", "Common"],
        ],
      },
    ]);
  });

  it("starts a list or a table right after a paragraph line", () => {
    expect(
      parseMarkdown("Lead-in:\n- Item\n\nAs a table:\n| A |\n| - |\n| 1 |"),
    ).toEqual([
      { kind: "p", text: "Lead-in:" },
      { kind: "ul", items: ["Item"] },
      { kind: "p", text: "As a table:" },
      { kind: "table", rows: [["A"], ["1"]] },
    ]);
  });

  it("returns nothing for blank text", () => {
    expect(parseMarkdown(" \n\n ")).toEqual([]);
  });
});

describe("Markdown", () => {
  it("renders bold and italics as elements and escapes everything else", () => {
    const out = html("**Two cantrips.** Learn *two*. <b>no</b>");
    expect(out).toContain("<strong>Two cantrips.</strong>");
    expect(out).toContain("<em>two</em>");
    expect(out).toContain("&lt;b&gt;no&lt;/b&gt;");
  });

  it("leaves a lone asterisk as it is", () => {
    expect(text(html("2 * 3"))).toBe("2 * 3");
  });

  it("renders a table with a header row", () => {
    const out = html("| A | B |\n| --- | --- |\n| 1 | **2** |");
    expect(out.match(/<th scope="col">/g)).toHaveLength(2);
    expect(out).toContain("<td><strong>2</strong></td>");
  });
});

describe("TableView", () => {
  it("renders numbers and labels the table", () => {
    const out = render(
      createElement(TableView, {
        table: { columns: ["Level"], rows: [[1], [2]] },
        label: "Progression",
      }),
    );
    expect(out).toContain('aria-label="Progression"');
    expect(text(out)).toBe("Level 1 2");
  });
});
