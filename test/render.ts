/** Renders components to HTML in Node, the way prerendering does, so tests can
 * check the markup without a browser. */
import { createElement, type ReactElement } from "react";
import { renderToString } from "react-dom/server";
import { MemoryRouter } from "react-router";

/** HTML for `element`, rendered as if the browser were at `url`. */
export function render(element: ReactElement, url = "/"): string {
  return renderToString(
    createElement(MemoryRouter, { initialEntries: [url] }, element),
  );
}

export type Anchor = {
  href: string;
  text: string;
  target?: string;
  rel?: string;
  current?: string;
};

/** Every link in `html`, with its visible and screen-reader text. */
export function anchors(html: string): Anchor[] {
  return [...html.matchAll(/<a\b([^>]*)>([\s\S]*?)<\/a>/g)].map(
    ([, attrs, inner]) => ({
      href: attr(attrs, "href") ?? "",
      text: text(inner),
      target: attr(attrs, "target"),
      rel: attr(attrs, "rel"),
      current: attr(attrs, "aria-current"),
    }),
  );
}

/** The text in `html`, tags removed and entities decoded. React's `<!-- -->`
 * markers between text pieces are dropped, not spaced, as a browser shows. */
export function text(html: string): string {
  return decode(html.replace(/<!--.*?-->/g, "").replace(/<[^>]*>/g, " "))
    .replace(/\s+/g, " ")
    .trim();
}

function attr(attrs: string, name: string): string | undefined {
  const m = attrs.match(new RegExp(`\\b${name}="([^"]*)"`));
  return m ? decode(m[1]) : undefined;
}

function decode(s: string): string {
  return s
    .replace(/&#x27;/g, "'")
    .replace(/&quot;/g, '"')
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&amp;/g, "&");
}
