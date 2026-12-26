/** Vitest hands back a class name for any key of a CSS module, so a class the
 * stylesheet lacks, or the wrong stylesheet, still renders a class in tests. In the
 * browser it renders none. This reads the files themselves instead. */
import { readdirSync, readFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

const APP = fileURLToPath(new URL("../app/", import.meta.url));

const components = readdirSync(APP, { recursive: true })
  .map(String)
  .filter((file) => file.endsWith(".tsx"))
  .map((file) => join(APP, file));

const IMPORT = /import (\w+) from "([^"]+\.module\.css)";/g;

function stylesheet(from: string, path: string): string {
  const file = path.startsWith("~/")
    ? join(APP, path.slice(2))
    : resolve(dirname(from), path);
  return readFileSync(file, "utf8");
}

/** Every class a stylesheet defines, comments left out. */
const classesIn = (css: string) =>
  new Set(
    [
      ...css.replace(/\/\*[\s\S]*?\*\//g, "").matchAll(/\.([a-zA-Z_][\w-]*)/g),
    ].map(([, name]) => name),
  );

describe("CSS modules", () => {
  it("finds the components that use them", () => {
    const users = components.filter((file) =>
      readFileSync(file, "utf8").includes(".module.css"),
    );
    expect(users.length).toBeGreaterThan(10);
  });

  for (const file of components) {
    const source = readFileSync(file, "utf8");
    // Import paths like "./ui.module.css" would read as uses of a class.
    const code = source.replace(/^import .*$/gm, "");
    for (const [, name, path] of source.matchAll(IMPORT)) {
      const short = file.slice(APP.length).replace(/\\/g, "/");
      it(`${short} only uses classes ${path} defines`, () => {
        const defined = classesIn(stylesheet(file, path));
        const used = new Set(
          [...code.matchAll(new RegExp(`\\b${name}\\.(\\w+)`, "g"))].map(
            ([, cls]) => cls,
          ),
        );
        expect([...used].filter((cls) => !defined.has(cls))).toEqual([]);
      });
    }
  }
});
