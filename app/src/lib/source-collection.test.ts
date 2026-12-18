/**
 * @license
 * Copyright 2025-present Ariakit FZ-LLC. All Rights Reserved.
 *
 * This software is proprietary. See the license.md file in the root of this
 * package for licensing terms.
 *
 * SPDX-License-Identifier: UNLICENSED
 */
import {
  mkdir,
  mkdtemp,
  readFile,
  rm,
  symlink,
  writeFile,
} from "node:fs/promises";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { expect, test } from "vitest";
import separator from "#app/docs/components/separator/index.react.tsx?source";
import separatorSolid from "#app/docs/components/separator/index.solid.tsx?source";
import codeBlock from "#app/recipes/code-block/index.react.tsx?source";
import type { Source } from "./source.ts";
import { sourcePlugin } from "./source.ts";

const APP_SRC_DIR = join(import.meta.dirname, "../");
const COMPONENTS_DIR = join(APP_SRC_DIR, "docs/components/");

async function loadSourceFile(file: string, aliasRoot = APP_SRC_DIR) {
  const plugin = sourcePlugin();
  const { load, resolveId } = plugin;
  if (typeof load !== "function" || typeof resolveId !== "function") {
    throw new TypeError("Expected source plugin hooks");
  }
  const context = {
    addWatchFile() {},
    // Resolve the fixture's relative and #app imports without requiring a
    // Vite server.
    resolve(id: string, importer?: string) {
      if (id.startsWith(".") && importer) {
        return { id: join(dirname(importer), id) };
      }
      if (!id.startsWith("#app/")) {
        throw new Error(`Unexpected import in the fixture: ${id}`);
      }
      return { id: join(aliasRoot, id.slice("#app/".length)) };
    },
  };
  const loadModule = async (id: string) => {
    const code = await Reflect.apply(load, context, [id]);
    if (typeof code !== "string") {
      throw new TypeError("Expected source plugin output");
    }
    return code;
  };
  // Returns the JSON text of the value that a module exports.
  const getExportedJson = (code: string) =>
    code
      .replace(/^import .+\n/gm, "")
      .trim()
      .replace(/^export default /, "")
      .replace(/;$/, "");
  const code = await loadModule(`${file}?source`);
  // Put the shared files that the module imports in place of their bindings,
  // like Vite does when it runs the module.
  const sharedFiles = new Map<string, string>();
  for (const [, name, specifier] of code.matchAll(
    /^import (\w+) from (".+");$/gm,
  )) {
    if (!name || !specifier) continue;
    const id = await Reflect.apply(resolveId, context, [JSON.parse(specifier)]);
    sharedFiles.set(name, getExportedJson(await loadModule(id)));
  }
  const json = getExportedJson(code).replace(
    /(?<=":)file\d+(?=[,}])/g,
    (name) => sharedFiles.get(name) ?? name,
  );
  const source: Source = JSON.parse(json);
  return source;
}

// Returns the CSS files that the first comment of a CSS file of @ariakit/ui
// says to import before it.
function getCssImportsInComment(content: string) {
  const comment = /^\/\*[\s\S]*?\*\//.exec(content)?.[0] ?? "";
  return [...comment.matchAll(/@import "\.\/([\w-]+\.css)";/g)].map(
    ([, name]) => name,
  );
}

test("collects separator source and dependencies", async () => {
  const entry = join(COMPONENTS_DIR, "separator/index.react.tsx");

  expect(separator.name).toBe("components/separator");
  // The shown files of @ariakit/ui bring the packages that they use.
  expect(Object.keys(separator.dependencies)).toEqual([
    "react",
    "react-dom",
    "@ariakit/react",
    "clava",
    "tailwindcss",
    "@ariakit/tailwind",
  ]);
  expect(Object.keys(separator.devDependencies)).toEqual([
    "@types/react",
    "@types/react-dom",
  ]);
  // The original files of @ariakit/ui stay out, since every source would hold a
  // copy of them.
  expect(Object.keys(separator.sources)).toEqual([entry]);
  expect(separator.sources[entry]?.content).toBe(
    await readFile(entry, "utf-8"),
  );
  expect(Object.keys(separator.sources[entry]?.dependencies ?? {})).toEqual([
    "react",
    "react-dom",
    "@ariakit/react",
  ]);
});

test("shows the files of @ariakit/ui that an example uses as its own files", () => {
  const names = Object.keys(separator.files);
  // The example files come first, then the code of @ariakit/ui, then the CSS.
  expect(names[0]).toBe("index.tsx");
  expect(names).toEqual(
    expect.arrayContaining([
      "separator.tsx",
      "frame.tsx",
      "utils.ts",
      "index.css",
      "ui.css",
      "separator.css",
    ]),
  );
  const firstCss = names.findIndex((name) => name.endsWith(".css"));
  expect(names.slice(firstCss).every((name) => name.endsWith(".css"))).toBe(
    true,
  );
  for (const file of Object.values(separator.files)) {
    expect(file.content).not.toContain('"@ariakit/ui');
  }
  const index = separator.files["index.tsx"]?.content;
  expect(index).toContain('import { Frame } from "./frame.tsx";');
  expect(index).toContain('import { separator } from "./separator.tsx";');
  // The style recipe goes at the top of its style component file, which shows
  // also when the example imports only the style recipe.
  const shown = separator.files["separator.tsx"]?.content ?? "";
  const recipe = shown.indexOf("export const separator = cv(");
  expect(recipe).toBeGreaterThan(0);
  expect(shown.indexOf("export function Separator(")).toBeGreaterThan(recipe);
  expect(shown).not.toContain("./separator.tsx");
});

test("points the comments of the shown CSS files to the shown files", () => {
  // The source CSS file names its style recipe file, separator.ts.
  expect(separator.files["separator.css"]?.content).toMatch(
    /^\/\* The CSS of the separator style recipe in separator\.tsx\. Import this file\n {3}after ui\.css/,
  );
  expect(separatorSolid.files["separator.css"]?.content).toMatch(
    /^\/\* The CSS of the separator style recipe in separator\.ts\. Import this file/,
  );
  // Each comment line stays within 80 characters after the longer names.
  for (const file of Object.values(separator.files)) {
    const comment = /^\/\*[\s\S]*?\*\//.exec(file.content)?.[0] ?? "";
    for (const line of comment.split("\n")) {
      expect(line.length, line).toBeLessThanOrEqual(80);
    }
  }
});

test("shows the style recipe files of an example without style components apart", () => {
  const names = Object.keys(separatorSolid.files);
  expect(names).toEqual(
    expect.arrayContaining(["index.tsx", "separator.ts", "frame.ts"]),
  );
  expect(names).not.toContain("separator.tsx");
  expect(separatorSolid.files["index.tsx"]?.content).toContain(
    'import { separator } from "./separator.ts";',
  );
});

test("imports the shown CSS files from one entry in the order they need", () => {
  const entry = codeBlock.files["index.css"]?.content ?? "";
  const imports = [...entry.matchAll(/^@import "(.+)";$/gm)].map(
    ([, path]) => path,
  );
  const cssNames = Object.keys(codeBlock.files).filter(
    (name) => name.endsWith(".css") && name !== "index.css",
  );
  expect(imports).toEqual([
    "tailwindcss",
    ...cssNames.map((name) => `./${name}`),
  ]);
  // Each CSS file comes after the files that its first comment lists.
  for (const [position, name] of cssNames.entries()) {
    const content = codeBlock.files[name]?.content ?? "";
    for (const before of getCssImportsInComment(content)) {
      if (before === name) continue;
      expect(cssNames.slice(0, position), `before ${name}`).toContain(before);
    }
  }
});

test("points the imports of nested route files to the shown files of @ariakit/ui", async () => {
  const root = await mkdtemp(join(tmpdir(), "ariakit-source-collection-"));
  const entry = join(root, "page.tsx");
  const route = join(root, "@tabs/new/page.tsx");

  try {
    // The fixture resolves its packages, such as @ariakit/ui, like the app.
    await symlink(
      join(APP_SRC_DIR, "../node_modules"),
      join(root, "node_modules"),
    );
    await mkdir(dirname(route), { recursive: true });
    await writeFile(entry, "export default function Page() {}\n");
    await writeFile(
      route,
      [
        'import { Button } from "@ariakit/ui/components/button.ariakit.react";',
        "export default function Page() { return <Button />; }",
        "",
      ].join("\n"),
    );

    const source = await loadSourceFile(entry, root);

    expect(Object.keys(source.files)).toEqual(
      expect.arrayContaining(["@tabs/new/page.tsx", "button.tsx"]),
    );
    expect(source.files["@tabs/new/page.tsx"]?.content).toContain(
      'import { Button } from "../../button.tsx";',
    );
  } finally {
    await rm(root, { recursive: true, force: true });
  }
});

test("joins the imports that point to the same shown file", async () => {
  const root = await mkdtemp(join(tmpdir(), "ariakit-source-collection-"));
  const entry = join(root, "index.react.tsx");

  try {
    // The fixture resolves its packages, such as @ariakit/ui, like the app.
    await symlink(
      join(APP_SRC_DIR, "../node_modules"),
      join(root, "node_modules"),
    );
    await writeFile(
      entry,
      [
        'import { Button } from "@ariakit/ui/components/button.ariakit.react";',
        'import { button } from "@ariakit/ui/styles/button";',
        "export default function Example() { return <Button {...button.jsx()} />; }",
        "",
      ].join("\n"),
    );

    const source = await loadSourceFile(entry, root);

    const content = source.files["index.tsx"]?.content ?? "";
    expect(content.match(/from "\.\/button\.tsx";/g)).toHaveLength(1);
    expect(content).toContain('import { Button, button } from "./button.tsx";');
  } finally {
    await rm(root, { recursive: true, force: true });
  }
});

test("cached flattened files use the current source base directory", async () => {
  const root = await mkdtemp(join(tmpdir(), "ariakit-source-collection-"));
  const parentFile = join(root, "page.tsx");
  const nestedDir = join(root, "nested");
  const nestedFile = join(nestedDir, "page.tsx");

  try {
    await mkdir(nestedDir);
    await writeFile(parentFile, "export default function Page() {}");
    await writeFile(nestedFile, "export default function Page() {}");

    const parent = await loadSourceFile(parentFile);
    const nested = await loadSourceFile(nestedFile);

    expect(Object.keys(parent.files)).toEqual(["page.tsx", "nested/page.tsx"]);
    expect(Object.keys(nested.files)).toEqual(["page.tsx"]);
  } finally {
    await rm(root, { recursive: true, force: true });
  }
});

test("keeps imports of nested route files pointing at the shown files", async () => {
  const root = await mkdtemp(join(tmpdir(), "ariakit-source-collection-"));
  const routeDir = join(root, "@tabs/new");
  const entry = join(root, "page.tsx");
  const route = join(routeDir, "page.tsx");
  const list = join(root, "list.tsx");
  const shared = join(root, "data.ts");

  try {
    await mkdir(routeDir, { recursive: true });
    await writeFile(entry, "export default function Page() {}\n");
    await writeFile(list, "export function List() {}\n");
    await writeFile(shared, 'export const data = "Shared data";\n');
    await writeFile(
      route,
      [
        'import { data } from "#app/data.ts";',
        'import { List } from "../../list.tsx";',
        "export default function Page() { return <List data={data} />; }",
        "",
      ].join("\n"),
    );

    const source = await loadSourceFile(entry, root);

    expect(Object.keys(source.files)).toEqual(
      expect.arrayContaining(["@tabs/new/page.tsx", "list.tsx", "data.ts"]),
    );
    const content = source.files["@tabs/new/page.tsx"]?.content;
    expect(content).toContain('import { data } from "../../data.ts";');
    expect(content).toContain('import { List } from "../../list.tsx";');
  } finally {
    await rm(root, { recursive: true, force: true });
  }
});

test("flattens shared alias imports without changing class order", async () => {
  const root = await mkdtemp(join(tmpdir(), "ariakit-source-collection-"));
  const exampleDir = join(root, "example");
  // A filename without a framework suffix needs no packages in the temp dir.
  const entry = join(exampleDir, "index.tsx");
  const shared = join(root, "data.ts");
  const classes = "w-120 max-w-[100cqi] flex flex-col gap-6";
  const entryContent = [
    'import { data } from "#app/data.ts";',
    `export default function Example() { return <div className="${classes}">{data}</div>; }`,
  ].join("\n");
  const sharedContent = 'export const data = "Shared data";\n';

  try {
    await mkdir(exampleDir);
    await writeFile(entry, entryContent);
    await writeFile(shared, sharedContent);

    const source = await loadSourceFile(entry, root);

    expect(Object.keys(source.sources)).toEqual([entry, shared]);
    expect(source.sources[entry]?.content).toBe(entryContent);
    expect(source.sources[shared]?.content).toBe(sharedContent);
    expect(Object.keys(source.files)).toEqual(["index.tsx", "data.ts"]);
    // Rewriting the alias also formats the file with oxfmt.
    expect(source.files["index.tsx"]?.content).toBe(
      'import { data } from "./data.ts";\n' +
        "export default function Example() {\n" +
        `  return <div className="${classes}">{data}</div>;\n` +
        "}\n",
    );
    expect(source.files["data.ts"]?.content).toBe(sharedContent);
  } finally {
    await rm(root, { recursive: true, force: true });
  }
});
