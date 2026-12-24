import type { ReactNode } from "react";

import type { Table } from "./catalog";
import styles from "./markdown.module.css";

export type Block =
  | { kind: "p"; text: string }
  | { kind: "ul"; items: string[] }
  | { kind: "table"; rows: string[][] };

const BULLET = /^[-*]\s+/;
const INLINE = /(\*\*[^*]+\*\*|\*[^*]+\*)/g;

const cells = (line: string) =>
  line
    .replace(/^\|/, "")
    .replace(/\|$/, "")
    .split("|")
    .map((cell) => cell.trim());

const isDivider = (line: string) =>
  cells(line).every((cell) => /^:?-+:?$/.test(cell));

/** One block per run of lines of the same kind. A blank line ends a block; a line that
 * isn't a bullet or a table row continues the paragraph or list item above it. */
export function parseMarkdown(source: string): Block[] {
  const blocks: Block[] = [];
  let open: Block | null = null;

  for (const raw of source.split("\n")) {
    const line = raw.trim();
    if (line === "") {
      open = null;
    } else if (line.startsWith("|")) {
      if (isDivider(line)) continue;
      if (open?.kind !== "table") {
        open = { kind: "table", rows: [] };
        blocks.push(open);
      }
      open.rows.push(cells(line));
    } else if (BULLET.test(line)) {
      if (open?.kind !== "ul") {
        open = { kind: "ul", items: [] };
        blocks.push(open);
      }
      open.items.push(line.replace(BULLET, ""));
    } else if (open?.kind === "ul") {
      open.items[open.items.length - 1] += ` ${line}`;
    } else if (open?.kind === "p") {
      open.text += ` ${line}`;
    } else {
      open = { kind: "p", text: line };
      blocks.push(open);
    }
  }
  return blocks;
}

function inline(text: string): ReactNode[] {
  return text
    .split(INLINE)
    .filter(Boolean)
    .map((part, i) => {
      if (part.startsWith("**") && part.endsWith("**")) {
        return <strong key={i}>{part.slice(2, -2)}</strong>;
      }
      if (part.startsWith("*") && part.endsWith("*")) {
        return <em key={i}>{part.slice(1, -1)}</em>;
      }
      return part;
    });
}

export function Markdown({ source }: { source: string }) {
  return (
    <div className={styles.markdown}>
      {parseMarkdown(source).map((block, i) => {
        switch (block.kind) {
          case "p":
            return <p key={i}>{inline(block.text)}</p>;
          case "ul":
            return (
              <ul key={i} className={styles.list}>
                {block.items.map((item, j) => (
                  <li key={j}>{inline(item)}</li>
                ))}
              </ul>
            );
          case "table": {
            const [columns, ...rows] = block.rows;
            return <TableView key={i} table={{ columns, rows }} />;
          }
        }
      })}
    </div>
  );
}

export function TableView({ table, label }: { table: Table; label?: string }) {
  return (
    <div className={styles.scroller}>
      <table className={styles.table} aria-label={label}>
        <thead>
          <tr>
            {table.columns.map((column, i) => (
              <th key={i} scope="col">
                {inline(column)}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {table.rows.map((row, r) => (
            <tr key={r}>
              {row.map((cell, i) => (
                <td key={i}>{inline(String(cell))}</td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
