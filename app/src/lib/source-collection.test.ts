/**
 * @license
 * Copyright 2025-present Ariakit FZ-LLC. All Rights Reserved.
 *
 * This software is proprietary. See the license.md file in the root of this
 * package for licensing terms.
 *
 * SPDX-License-Identifier: UNLICENSED
 */
import { globSync } from "node:fs";
import {
  mkdir,
  mkdtemp,
  readFile,
  realpath,
  rm,
  symlink,
  writeFile,
} from "node:fs/promises";
import { tmpdir } from "node:os";
import { dirname, join, relative } from "node:path";
import nextjsTabs from "nextjs/pages/tabs/nextjs?source";
import { expect, onTestFinished, test } from "vitest";
import separator from "#app/docs/components/separator/index.react.tsx?source";
import separatorSolid from "#app/docs/components/separator/index.solid.tsx?source";
import {
  getInlinedCompanionFiles,
  getInlinedFileName,
} from "./source-inline.ts";
import type { Source } from "./source.ts";
import { collectSource, sourcePlugin } from "./source.ts";

const APP_SRC_DIR = join(import.meta.dirname, "../");
const COMPONENTS_DIR = join(APP_SRC_DIR, "docs/components/");
const RECIPES_DIR = join(APP_SRC_DIR, "recipes/");

/**
 * Creates a project whose `#app` imports start at its folder, as in the app.
 */
async function createRoot() {
  const path = await mkdtemp(join(tmpdir(), "ariakit-source-collection-"));
  // The temporary folder can be a link, and an import resolves to a real path.
  const root = await realpath(path);
  const manifest = { imports: { "#app/*": "./*" } };
  await writeFile(join(root, "package.json"), JSON.stringify(manifest));
  return root;
}

/** Loads the `?source` module of a file as Vite does. */
async function loadEntry(file: string) {
  const { load } = sourcePlugin();
  if (typeof load !== "function") {
    throw new TypeError("Expected a source plugin hook");
  }
  const context = {
    addWatchFile() {},
    resolve: (id: string, importer: string) => ({
      id: join(dirname(importer), id),
    }),
  };
  const code: unknown = await Reflect.apply(load, context, [`${file}?source`]);
  if (typeof code !== "string") {
    throw new TypeError("Expected source plugin output");
  }
  const source: Source = JSON.parse(
    code.replace(/^export default /, "").replace(/;$/, ""),
  );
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

test("shows the entry file with the import paths of the CLI", () => {
  expect(separator.name).toBe("components/separator");
  expect(separator.fileName).toBe("index.tsx");
  expect(separator.code).toContain('import { Frame } from "./ui/frame.tsx";');
  // The style recipe is in the file of its style component.
  expect(separator.code).toContain(
    'import { separator } from "./ui/separator.tsx";',
  );
  // An example without style components has files of its own for them.
  expect(separatorSolid.fileName).toBe("index.tsx");
  expect(separatorSolid.code).toContain(
    'import { separator } from "./ui/separator.ts";',
  );
});

test("shows the layout of a Next.js example", () => {
  expect(nextjsTabs.name).toBe("tabs/nextjs");
  expect(nextjsTabs.fileName).toBe("layout.tsx");
  expect(nextjsTabs.code).toContain(
    'import { FileTabs } from "./file-tabs.tsx";',
  );
});

test("shows the import of a util in the folder of the utils", async () => {
  const root = await createRoot();
  onTestFinished(() => rm(root, { recursive: true }));
  // The fixture resolves its packages like the app.
  const modules = join(APP_SRC_DIR, "../node_modules");
  await symlink(modules, join(root, "node_modules"));
  const entry = join(root, "index.react.tsx");
  const util = join(APP_SRC_DIR, "../../packages/ariakit-ui/src/utils/keys.ts");
  await writeFile(entry, `import "${relative(root, util)}";\n`);
  const { code } = await loadEntry(entry);
  expect(code).toContain('import "./ui/utils/keys.ts";');
});

test("includes the Solid runtime and DOM renderer for Solid JSX", async () => {
  const entry = join(COMPONENTS_DIR, "separator/index.solid.tsx");
  const source = await collectSource({ entry });
  expect(source.dependencies).toHaveProperty("solid-js");
  expect(source.dependencies).toHaveProperty("@solidjs/web");
});

test("collects the files and packages of an example", async () => {
  const entry = join(COMPONENTS_DIR, "separator/index.react.tsx");
  const source = await collectSource({ entry });
  // The files of @ariakit/ui bring the packages that they use.
  expect(Object.keys(source.dependencies)).toEqual([
    "react",
    "react-dom",
    "@ariakit/react",
    "clava",
    "@ariakit/tailwind",
  ]);
  expect(Object.keys(source.devDependencies)).toEqual([
    "@types/react",
    "@types/react-dom",
  ]);
  // The original files of @ariakit/ui stay out, because each source would hold
  // a copy of them.
  expect(Object.keys(source.sources)).toEqual([entry]);
  expect(source.sources[entry]?.content).toBe(await readFile(entry, "utf-8"));

  const names = Object.keys(source.files);
  expect(names).toEqual(
    expect.arrayContaining([
      "index.tsx",
      // The example uses only its style recipe.
      "separator.tsx",
      "frame.tsx",
      // `highlight.server.ts` needs this one, so it brings no component.
      "layer.styles.ts",
      // A style recipe without a component, and a util.
      "edge.ts",
      "styles.ts",
      "ui.css",
      "separator.css",
    ]),
  );
  expect(names).not.toContain("frame.styles.ts");
  expect(names).not.toContain("layer.tsx");
  // The example files come first, then the code of @ariakit/ui, then the CSS.
  expect(names[0]).toBe("index.tsx");
  const firstCss = names.findIndex((name) => name.endsWith(".css"));
  expect(names.slice(firstCss).every((name) => name.endsWith(".css"))).toBe(
    true,
  );
  expect(source.files["index.tsx"]?.content).toContain(
    'import { separator } from "./separator.tsx";',
  );
  expect(source.files["layer.styles.ts"]?.content).toContain(
    "export const layer = cv(",
  );
  // The style recipe goes at the top of its style component file.
  const shown = source.files["separator.tsx"]?.content ?? "";
  const recipe = shown.indexOf("export const separator = cv(");
  expect(recipe).toBeGreaterThan(0);
  expect(shown.indexOf("export function Separator(")).toBeGreaterThan(recipe);
  expect(shown).not.toContain("./separator.tsx");
  // Each import between the files has a file.
  for (const [name, file] of Object.entries(source.files)) {
    expect(file.content).not.toContain('"@ariakit/ui');
    if (name.endsWith(".css")) continue;
    for (const [, path] of file.content.matchAll(/ from "\.\/(.+)";/g)) {
      expect(names, name).toContain(path);
    }
  }
});

test("points the comments of the CSS files to the files of the example", async () => {
  const entry = join(COMPONENTS_DIR, "separator/index.react.tsx");
  const { files } = await collectSource({ entry });
  // The source CSS file names its style recipe file, separator.ts.
  expect(files["separator.css"]?.content).toMatch(
    /^\/\* The CSS of the separator style recipe in separator\.tsx\. Import this file\n {3}after ui\.css/,
  );
  // Each comment line stays within 80 characters after the longer names.
  for (const file of Object.values(files)) {
    const comment = /^\/\*[\s\S]*?\*\//.exec(file.content)?.[0] ?? "";
    for (const line of comment.split("\n")) {
      expect(line.length, line).toBeLessThanOrEqual(80);
    }
  }
});

test("collects the CSS files in the order they need", async () => {
  const entry = join(RECIPES_DIR, "dialog/settings/index.react.tsx");
  const { files } = await collectSource({ entry });
  const cssNames = Object.keys(files).filter((name) => name.endsWith(".css"));
  expect(cssNames[0]).toBe("ui.css");
  // Each CSS file comes after the files that its first comment lists.
  for (const [position, name] of cssNames.entries()) {
    const content = files[name]?.content ?? "";
    for (const before of getCssImportsInComment(content)) {
      if (before === name) continue;
      expect(cssNames.slice(0, position), `before ${name}`).toContain(before);
    }
  }
});

test("takes no code in a string for an import", async () => {
  const root = await createRoot();
  onTestFinished(() => rm(root, { recursive: true }));
  // The fixture resolves its packages like the app.
  const modules = join(APP_SRC_DIR, "../node_modules");
  await symlink(modules, join(root, "node_modules"));
  const entry = join(root, "index.react.tsx");
  // The file does not exist, so its import would be an error.
  const content = `const code = \`import { useToggle } from "./use-toggle.ts";\`;

export default function Example() {
  return code;
}
`;
  await writeFile(entry, content);
  const { files } = await collectSource({ entry });
  expect(Object.keys(files)).toEqual(["index.tsx"]);
});

test("each file of @ariakit/ui has its own name", () => {
  const uiDir = join(APP_SRC_DIR, "../../packages/ariakit-ui/src");
  const paths = globSync("**/*.{ts,tsx,css}", { cwd: uiDir })
    .filter((path) => !path.includes(".test."))
    .map((path) => join(uiDir, path));
  const options = { styleComponents: true };
  // A style recipe and its component are one file.
  const isMerged = (path: string) =>
    path.endsWith(".ts") && getInlinedCompanionFiles(path, options).length > 0;
  const names = paths
    .filter((path) => !isMerged(path))
    .map((path) => getInlinedFileName(path, options));
  expect(names).toEqual(
    expect.arrayContaining(["button.tsx", "create-render.ts"]),
  );
  // Each other style recipe of a component is in the client file of the
  // component, so server code cannot call it.
  expect(names.filter((name) => name.endsWith(".styles.ts"))).toEqual([
    "layer.styles.ts",
  ]);
  // An import has no ending in some projects.
  const stems = names
    .filter((name) => !name.endsWith(".css"))
    .map((name) => name.replace(/\.tsx?$/, ""));
  const duplicates = stems.filter((stem, i) => stems.indexOf(stem) !== i);
  expect(duplicates).toEqual([]);
});

test("points the imports of nested route files to the shown files of @ariakit/ui", async () => {
  const root = await createRoot();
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

    const source = await collectSource({ entry });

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
  const root = await createRoot();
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

    const source = await collectSource({ entry });

    const content = source.files["index.tsx"]?.content ?? "";
    expect(content.match(/from "\.\/button\.tsx";/g)).toHaveLength(1);
    expect(content).toContain('import { Button, button } from "./button.tsx";');
  } finally {
    await rm(root, { recursive: true, force: true });
  }
});

test("cached flattened files use the current source base directory", async () => {
  const root = await createRoot();
  const parentFile = join(root, "page.tsx");
  const nestedDir = join(root, "nested");
  const nestedFile = join(nestedDir, "page.tsx");

  try {
    await mkdir(nestedDir);
    await writeFile(parentFile, "export default function Page() {}");
    await writeFile(nestedFile, "export default function Page() {}");

    const parent = await collectSource({ entry: parentFile });
    const nested = await collectSource({ entry: nestedFile });

    expect(Object.keys(parent.files)).toEqual(["page.tsx", "nested/page.tsx"]);
    expect(Object.keys(nested.files)).toEqual(["page.tsx"]);
  } finally {
    await rm(root, { recursive: true, force: true });
  }
});

test("keeps imports of nested route files pointing at the shown files", async () => {
  const root = await createRoot();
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

    const source = await collectSource({ entry });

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

test("points the import of a helper from another folder at the shown file", async () => {
  const root = await createRoot();
  const exampleDir = join(root, "example");
  const sharedDir = join(root, "shared");
  const entry = join(exampleDir, "index.tsx");

  try {
    await mkdir(exampleDir);
    await mkdir(sharedDir);
    await writeFile(entry, 'export { data } from "#app/shared/data.ts";\n');
    await writeFile(join(sharedDir, "data.ts"), "export const data = 1;\n");

    const { files } = await collectSource({ entry });

    expect(Object.keys(files)).toEqual(["index.tsx", "shared/data.ts"]);
    expect(files["index.tsx"]?.content).toBe(
      'export { data } from "./shared/data.ts";\n',
    );
  } finally {
    await rm(root, { recursive: true, force: true });
  }
});

test("keeps the relative import of a folder that starts with a dot", async () => {
  const root = await createRoot();
  const entry = join(root, "index.tsx");
  const content = 'export { data } from "./.helpers/data.ts";\n';

  try {
    await mkdir(join(root, ".helpers"));
    await writeFile(entry, content);
    await writeFile(join(root, ".helpers/data.ts"), "export const data = 1;\n");

    const { files } = await collectSource({ entry });

    expect(Object.keys(files)).toEqual(["index.tsx", ".helpers/data.ts"]);
    expect(files["index.tsx"]?.content).toBe(content);
  } finally {
    await rm(root, { recursive: true, force: true });
  }
});

test("flattens shared alias imports without changing class order", async () => {
  const root = await createRoot();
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

    const source = await collectSource({ entry });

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
