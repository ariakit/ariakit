/**
 * @license
 * Copyright 2025-present Ariakit FZ-LLC. All Rights Reserved.
 *
 * This software is proprietary. See the license.md file in the root of this
 * package for licensing terms.
 *
 * SPDX-License-Identifier: UNLICENSED
 */
import { readFileSync } from "node:fs";
import { join } from "node:path";
import type { Plugin } from "vite";
import { hasPlusExamples, PLUS_DIR } from "./plus-folder.ts";

/** The components of the private folder, in `ui` and in the recipes. */
const component = new RegExp(`^#app/${PLUS_DIR}/.+\\.react\\.tsx$`);
const missingId = "\0ariakit-missing-plus:";

/**
 * Returns the names that a file imports from a module, or exports from it,
 * without the types.
 */
function getImportedNames(code: string, source: string) {
  // Each `from` belongs to the nearest statement before it.
  const statements = code.matchAll(
    /^(?:import|export)\s+((?:(?!^(?:import|export)\s)[^])*?)\s*from\s*["']([^"']+)["']/gm,
  );
  return Array.from(statements).flatMap(([, clause = "", from]) => {
    if (from !== source) return [];
    const text = clause.replace(/\/\*[\s\S]*?\*\/|\/\/.*/g, "").trim();
    if (/^type\s/.test(text)) return [];
    const [, list] = /^\{([^}]*)\}$/.exec(text) ?? [];
    if (list == null) {
      throw new Error(`Import the parts of ${source} by their names`);
    }
    return list
      .split(",")
      .map((name) => name.trim().split(/\s+as\s+/)[0] ?? "")
      .filter((name) => name && !name.startsWith("type "));
  });
}

/**
 * Lets the site use a component with Ariakit Plus in a checkout without the
 * private folder: each name that a file imports is a component that shows only
 * its content. With the folder, it does nothing, so a wrong path is an error.
 * For the types, see `env.d.ts`.
 */
export function missingPlusPlugin(srcDir: string): Plugin {
  const hasPlus = hasPlusExamples(srcDir);
  // The module has no folder, so Vite would look for `#app` in the package of
  // its root, which for the browser tests is not the app.
  const missingPart = join(srcDir, "components/missing-part.react.tsx");
  return {
    name: "ariakit-missing-plus",
    enforce: "pre",
    resolveId(source, importer) {
      if (hasPlus || !importer || !component.test(source)) return;
      // An Astro file has its parts as modules with a query.
      const code = readFileSync(importer.replace(/\?.*$/, ""), "utf8");
      // A file can import a name and also export it.
      const names = new Set(getImportedNames(code, source));
      return missingId + [...names].join(",");
    },
    load(id) {
      if (!id.startsWith(missingId)) return;
      const names = id.slice(missingId.length).split(",").filter(Boolean);
      const exports = names.map((name) => `MissingPart as ${name}`).join(", ");
      return `export { ${exports} } from ${JSON.stringify(missingPart)};`;
    },
  };
}
