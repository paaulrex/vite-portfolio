/** Readers for the character creator's form markup, shared by its step tests. */
import { text } from "./render";

export type Tile = {
  group: string;
  checked: boolean;
  disabled: boolean;
  label: string;
};

/** Every radio or checkbox in `html`, with the text of the label around it. */
function tiles(html: string, type: "radio" | "checkbox"): Tile[] {
  return [...html.matchAll(/<label[^>]*>([\s\S]*?)<\/label>/g)].flatMap(
    ([, inner]) => {
      const input = inner.match(
        new RegExp(`<input[^>]*type="${type}"[^>]*>`),
      )?.[0];
      if (!input) return [];
      return [
        {
          group: input.match(/name="([^"]*)"/)?.[1] ?? "",
          checked: /\bchecked=""/.test(input),
          disabled: /\bdisabled=""/.test(input),
          label: text(inner),
        },
      ];
    },
  );
}

export const radios = (html: string) => tiles(html, "radio");
export const checkboxes = (html: string) => tiles(html, "checkbox");

/** The inside of the fieldset whose legend is `legend`, or "" if there is none.
 * React's `<!-- -->` markers between text pieces are ignored. */
export function fieldset(html: string, legend: string): string {
  const pattern = `<fieldset[^>]*><legend[^>]*>${legend}</legend>([\\s\\S]*?)</fieldset>`;
  return html.replace(/<!-- -->/g, "").match(new RegExp(pattern))?.[1] ?? "";
}

export type Option = { name: string; selected: boolean };

const options = (inner: string): Option[] =>
  [...inner.matchAll(/<option([^>]*)>([^<]*)<\/option>/g)].map(
    ([, attrs, name]) => ({ name, selected: attrs.includes('selected=""') }),
  );

/** The options of the select a <label> names, or null if there is no such select. */
export function select(html: string, label: string): Option[] | null {
  const forId = html.match(
    new RegExp(`<label for="([^"]*)"[^>]*>${label}</label>`),
  )?.[1];
  if (!forId) return null;
  const inner = html.match(
    new RegExp(`<select[^>]*id="${forId}"[^>]*>([\\s\\S]*?)</select>`),
  )![1];
  return options(inner);
}

/** The options of the select with this aria-label, or null if there is none. */
export function selectLabelled(html: string, label: string): Option[] | null {
  const inner = html.match(
    new RegExp(`<select[^>]*aria-label="${label}"[^>]*>([\\s\\S]*?)</select>`),
  )?.[1];
  return inner === undefined ? null : options(inner);
}

/** Whether the button with this aria-label can be pressed, or null if there is
 * no such button. */
export function pressable(html: string, label: string): boolean | null {
  const attrs = html.match(
    new RegExp(`<button([^>]*aria-label="${label}"[^>]*)>`),
  )?.[1];
  return attrs === undefined ? null : !/\bdisabled=""/.test(attrs);
}

/** Whether the button whose text is `name` can be pressed, or null if there is
 * no such button. */
export function pressableText(html: string, name: string): boolean | null {
  const attrs = [...html.matchAll(/<button([^>]*)>([\s\S]*?)<\/button>/g)].find(
    ([, , inner]) => text(inner) === name,
  )?.[1];
  return attrs === undefined ? null : !/\bdisabled=""/.test(attrs);
}

/** The text of each row of the table with this aria-label, cells joined by
 * spaces. A select reads as its chosen option. */
export function tableRows(html: string, label: string): string[] {
  const table = html.match(
    new RegExp(`<table[^>]*aria-label="${label}"[^>]*>([\\s\\S]*?)</table>`),
  )?.[1];
  if (table === undefined) return [];
  const body = table.match(/<tbody>([\s\S]*?)<\/tbody>/)![1];
  return [...body.matchAll(/<tr[^>]*>([\s\S]*?)<\/tr>/g)].map(([, row]) =>
    text(
      row.replace(
        /<select[\s\S]*?<\/select>/g,
        (tag) => tag.match(/<option[^>]*selected=""[^>]*>([^<]*)</)?.[1] ?? "",
      ),
    ),
  );
}
