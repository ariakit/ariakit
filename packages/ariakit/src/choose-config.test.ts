import { chmodSync, mkdirSync } from "node:fs";
import { join } from "node:path";
import { expect, test } from "vitest";
import { chooseConfig } from "./choose-config.ts";
import type { ChooseConfigParams } from "./choose-config.ts";
import { formatConfig, readConfig } from "./config.ts";
import { readProject } from "./project.ts";
import type { FileId } from "./protocol.ts";
import { findTailwindImport } from "./stylesheet.ts";
import { getVersion } from "./test-utils/fixtures.ts";
import { createFolder, createProject } from "./test-utils/project.ts";
import type { TestFolder } from "./test-utils/project.ts";
import { getEndings } from "./tsconfig.ts";

function choose(
  folder: TestFolder,
  options: Omit<ChooseConfigParams, "project" | "manifest"> = {},
) {
  const project = readProject(folder.path);
  if (!project.ok) throw new Error(project.message);
  return chooseConfig({
    project: project.value,
    manifest: getVersion("2026-12-15").manifest,
    ...options,
  });
}

/** The default folders in a `components` folder. */
function getFolders(base: string, name = "ui") {
  return {
    examples: base,
    components: `${base}/${name}`,
    styles: `${base}/${name}`,
    utils: `${base}/${name}/utils`,
  };
}

test.each([
  ["astro", "src/components", "src/styles/global.css", "keep", false],
  ["next", "components", "app/globals.css", "remove", true],
  ["next-src", "src/components", "src/app/globals.css", "remove", true],
  ["react-router", "app/components", "app/app.css", "remove", false],
  ["tanstack-start", "src/components", "src/styles.css", "keep", false],
  ["vite", "src/components", "src/index.css", "keep", false],
] as const)(
  "chooses the settings of a new %s project",
  (name, components, css, endings, useClient) => {
    using folder = createProject(name);
    if (name === "astro") {
      // The setting is in the package of Astro.
      folder.write(
        "node_modules/astro/package.json",
        JSON.stringify({
          name: "astro",
          exports: { "./tsconfigs/*": "./tsconfigs/*.json" },
        }),
      );
      folder.write(
        "node_modules/astro/tsconfigs/strict.json",
        '{ "extends": "./base.json" }',
      );
      folder.write(
        "node_modules/astro/tsconfigs/base.json",
        `{
          "compilerOptions": {
            // Allow importing TypeScript files using their extension.
            "allowImportingTsExtensions": true,
          },
          "include": ["\${configDir}/**/*"]
        }`,
      );
    }
    const result = choose(folder);
    expect(result).toEqual({
      ok: true,
      value: {
        config: {
          format: 1,
          version: "2026-12-15",
          css,
          earlier: [],
          folders: getFolders(components),
          endings,
          useClient,
          files: [],
        },
        notes: [],
      },
    });
    if (!result.ok) return;
    // The program can read what it writes.
    folder.write("ariakit.json", formatConfig(result.value.config));
    expect(readConfig(folder.path)).toEqual({
      ok: true,
      value: result.value.config,
    });
  },
);

test.each([
  ["next", "app/components"],
  ["next-src", "src/app/components"],
  ["next-src", "components"],
  ["vite", "components"],
  ["react-router", "src/components"],
  // The starter kit of Laravel.
  ["vite", "resources/js/components"],
] as const)("in a %s project, an existing %s wins", (name, components) => {
  using folder = createProject(name);
  mkdirSync(join(folder.path, components), { recursive: true });
  expect(choose(folder)).toMatchObject({
    value: { config: { folders: getFolders(components) } },
  });
});

test.each([
  "button.tsx",
  "Dialog.tsx",
  "button-group.js",
  "ui.css",
  "index.css",
  "button/index.tsx",
])("takes another folder when ui has %s", (file) => {
  using folder = createProject("vite");
  folder.write(`src/components/ui/${file}`, "");
  folder.write("src/components/ui/card.tsx", "");
  const [name] = file.split("/");
  expect(choose(folder)).toMatchObject({
    value: {
      config: { folders: getFolders("src/components", "ariakit") },
      notes: [
        {
          code: "FOLDER",
          path: "src/components/ariakit",
          message: `src/components/ui already has ${name}, so our files go into src/components/ariakit.`,
        },
      ],
    },
  });
  // The person chose the folder, so a file in it is in the way later.
  expect(
    choose(folder, { folders: { components: "src/components/ui" } }),
  ).toMatchObject({
    value: { config: { folders: getFolders("src/components") }, notes: [] },
  });
});

test.each([
  {
    files: ["button.tsx"],
    newFiles: ["components/button.tsx", "components/button.styles.ts"],
    list: "button.tsx",
    change: "ui/button to ariakit/button",
  },
  {
    files: ["Dialog.tsx"],
    newFiles: ["components/dialog.tsx"],
    list: "Dialog.tsx",
    change: "ui/Dialog to ariakit/dialog",
  },
  {
    files: ["button/index.tsx"],
    newFiles: ["components/button.tsx"],
    list: "button",
    change: "ui/button to ariakit/button",
  },
  {
    files: ["button-group.tsx", "button.tsx", "dialog.tsx", "separator.tsx"],
    newFiles: ["components/separator.tsx"],
    list: "separator.tsx, button-group.tsx, button.tsx, and 1 more",
    change: "ui/separator to ariakit/separator",
  },
  {
    // The person has no button.
    files: ["dialog.tsx"],
    newFiles: ["components/button.tsx", "components/dialog.tsx"],
    list: "dialog.tsx",
    change: "ui/dialog to ariakit/dialog",
  },
  {
    // The first one is the one that the person asked for.
    files: ["button.tsx", "dialog.tsx"],
    newFiles: ["components/dialog.tsx", "components/button.tsx"],
    list: "dialog.tsx, button.tsx",
    change: "ui/dialog to ariakit/dialog",
  },
  {
    // Only a style recipe comes, as with the real `layer.styles.ts`.
    files: ["button.tsx", "dialog.tsx"],
    newFiles: ["components/button.styles.ts", "components/dialog.tsx"],
    list: "dialog.tsx, button.tsx",
    change: "ui/dialog to ariakit/dialog",
  },
] satisfies {
  files: string[];
  newFiles: FileId[];
  list: string;
  change: string;
}[])(
  "says how to use our file in place of $files",
  ({ files, newFiles, list, change }) => {
    using folder = createProject("next");
    for (const file of files) {
      folder.write(`components/ui/${file}`, "");
    }
    const message = `components/ui already has ${list}, so our files go into components/ariakit. To use ours in place of yours, change your imports outside of components/ui, such as ${change}. Some props differ, so run your type check after that.`;
    expect(choose(folder, { newFiles })).toMatchObject({
      value: { notes: [{ message }] },
    });
  },
);

test.each([
  { file: "button.tsx", newFiles: ["components/dialog.tsx"] },
  { file: "button.tsx", newFiles: ["components/button.styles.ts"] },
  { file: "button.css", newFiles: ["components/button.tsx"] },
  { file: "ui.css", newFiles: ["components/button.tsx", "styles/ui.css"] },
] satisfies { file: string; newFiles: FileId[] }[])(
  "$file has no import to change when add brings $newFiles",
  ({ file, newFiles }) => {
    using folder = createProject("next");
    folder.write(`components/ui/${file}`, "");
    const message = `components/ui already has ${file}, so our files go into components/ariakit.`;
    expect(choose(folder, { newFiles })).toMatchObject({
      value: { notes: [{ message }] },
    });
  },
);

test.each([
  {
    folders: { components: "src/components/ui" },
    imports: { components: "@/components/ui/" },
    expected: {
      components: "@/components/ui",
      utils: "@/components/ui/utils",
    },
  },
  // A package of a monorepo that imports itself.
  {
    folders: { components: "src/components" },
    imports: { components: "@acme/ui/components" },
    expected: {
      components: "@acme/ui/components",
      utils: "@acme/ui/components/utils",
    },
  },
  // Nobody knows how the import of the other folder starts.
  {
    folders: { components: "src/ui", utils: "src/lib", styles: "src/ui2" },
    imports: { components: "@/ui" },
    expected: { components: "@/ui" },
  },
  {
    folders: { components: "src/ui", utils: "src/lib" },
    imports: { components: "@/ui", utils: "@/lib" },
    expected: { components: "@/ui", utils: "@/lib" },
  },
  {
    folders: { utils: "src/lib" },
    imports: { utils: "@/lib" },
    expected: { utils: "@/lib" },
  },
  { folders: { components: "src/ui" }, imports: {}, expected: undefined },
])(
  "has the import paths $expected for $imports in $folders",
  ({ folders, imports, expected }) => {
    using folder = createProject("vite");
    const result = choose(folder, { folders, imports });
    if (!result.ok) throw new Error(result.message);
    expect(result.value.config.imports).toEqual(expected);
    // The program can read what it writes.
    folder.write("ariakit.json", formatConfig(result.value.config));
    expect(readConfig(folder.path)).toEqual({
      ok: true,
      value: result.value.config,
    });
  },
);

test("an import path needs its folder, and the right form", () => {
  using folder = createProject("vite");
  // The files of the person can be in the folder that the import means.
  folder.write("src/components/ui/button.tsx", "");
  expect(
    choose(folder, { imports: { components: "@/components/ui" } }),
  ).toEqual({
    ok: false,
    code: "REQUEST",
    message:
      "The import path for components needs a folder. Choose the folder for components too.",
  });
  const folders = { components: "src/ui" };
  // The helpers would go into `src/ui/utils`.
  expect(choose(folder, { folders, imports: { utils: "@/lib" } })).toEqual({
    ok: false,
    code: "REQUEST",
    message:
      "The import path for utils needs a folder. Choose the folder for utils too.",
  });
  expect(choose(folder, { folders, imports: { utils: "./ui" } })).toEqual({
    ok: false,
    code: "REQUEST",
    message:
      "The import path for utils is wrong: ./ui. Expected the start of an import, such as @/components/ui.",
  });
});

test.each([
  { name: "next", useClient: undefined, expected: true },
  { name: "next", useClient: false, expected: false },
  { name: "vite", useClient: undefined, expected: false },
  { name: "vite", useClient: true, expected: true },
] as const)(
  "a $name project with the answer $useClient has useClient: $expected",
  ({ name, useClient, expected }) => {
    using folder = createProject(name);
    const first = choose(folder, { useClient });
    if (!first.ok) throw new Error(first.message);
    const { config } = first.value;
    expect(config.useClient).toBe(expected);
    const { components, examples } = config.folders;
    config.files.push(
      "components/button.styles.ts",
      "components/button.tsx",
      "utils/use-description.ts",
    );
    folder.write("ariakit.json", formatConfig(config));
    for (const useClient of [undefined, expected]) {
      expect(choose(folder, { useClient })).toEqual({
        ok: true,
        value: { config, notes: [] },
      });
    }
    expect(choose(folder, { useClient: !expected })).toEqual({
      ok: false,
      code: "CONFIG",
      message: expected
        ? 'ariakit.json already has true for useClient. To change it, write false there, and remove the line "use client"; and the empty line after it from our files.'
        : `ariakit.json already has false for useClient. To change it, write true there, and start these files with the line "use client"; and an empty line: ${components}/button.tsx, ${components}/utils/use-description.ts, our examples in ${examples}.`,
    });
  },
);

/** A shared package of a monorepo with an app that has these packages. */
function createSharedPackage(
  dependencies: Record<string, string>,
  app = "apps/shop",
) {
  const folder = createFolder();
  const writePackage = (path: string, dependencies: Record<string, string>) =>
    folder.write(`${path}/package.json`, JSON.stringify({ dependencies }));
  folder.write("package.json", "{}");
  folder.write("pnpm-workspace.yaml", "packages:\n  - packages/*\n");
  writePackage(app, { react: "19", ...dependencies });
  // This one is no app.
  writePackage("packages/e2e", { next: "16" });
  writePackage("packages/ui", { react: "19", tailwindcss: "4.3.3" });
  folder.write("packages/ui/src/globals.css", '@import "tailwindcss";');
  return { ...folder, path: join(folder.path, "packages/ui") };
}

test("a package that a Next.js app can use has useClient", () => {
  using folder = createSharedPackage({ next: "16" });
  const note = {
    code: "CLIENT",
    message:
      'The files that need it start with "use client", because apps/shop uses Next.js.',
  };
  const first = choose(folder);
  expect(first).toMatchObject({
    value: { config: { useClient: true }, notes: [note] },
  });
  // The person or the agent knows it better.
  for (const options of [
    { useClient: false },
    { client: "mcp" as const },
  ] satisfies Partial<ChooseConfigParams>[]) {
    expect(choose(folder, options)).toMatchObject({
      value: { config: { useClient: false }, notes: [] },
    });
  }
  expect(choose(folder, { useClient: true })).toMatchObject({
    value: { config: { useClient: true }, notes: [] },
  });
  // Later, ariakit.json knows it.
  if (!first.ok) throw new Error(first.message);
  folder.write("packages/ui/ariakit.json", formatConfig(first.value.config));
  expect(choose(folder)).toMatchObject({ ok: true, value: { notes: [] } });
});

test("the Next.js app can be at the root of the monorepo", () => {
  using folder = createSharedPackage({ next: "16" }, ".");
  expect(choose(folder)).toMatchObject({
    value: {
      config: { useClient: true },
      notes: [
        {
          message:
            'The files that need it start with "use client", because the root of the monorepo uses Next.js.',
        },
      ],
    },
  });
});

test("names the shared package that brings Tailwind CSS", () => {
  using folder = createSharedPackage({ next: "16" });
  const app = { ...folder, path: join(folder.path, "../../apps/shop") };
  folder.write("apps/shop/src/globals.css", '@import "@acme/ui/globals.css";');
  expect(choose(app)).toMatchObject({
    code: "REQUIREMENT",
    message: expect.stringContaining("name it with --css."),
    data: { missing: ["tailwindcss"], packages: ["../../packages/ui"] },
  });
  expect(choose(app, { css: "src/globals.css" })).toMatchObject({ ok: true });
  expect(choose(app, { css: "src/a.css" })).toMatchObject({ code: "CSS" });
  // Here, the person only has to choose one.
  folder.write("apps/shop/src/a.css", '@import "tailwindcss";');
  folder.write("apps/shop/src/b.css", '@import "tailwindcss";');
  expect(choose(app)).toMatchObject({ code: "CSS" });
});

test.each([
  // The app has it, and only misses the import.
  { app: { tailwindcss: "4.3.3" }, root: {}, ui: { tailwindcss: "4.3.3" } },
  // All packages are at the root.
  { app: {}, root: { tailwindcss: "4.3.3" }, ui: {} },
])("asks for the import of Tailwind CSS (%j)", ({ app, root, ui }) => {
  using folder = createFolder();
  const write = (path: string, dependencies: object, rest = {}) => {
    const content = { ...rest, dependencies: { react: "19", ...dependencies } };
    folder.write(`${path}/package.json`, JSON.stringify(content));
  };
  folder.write("package-lock.json", "{}");
  write(".", root, { workspaces: ["*"] });
  write("apps/web", app);
  write("packages/ui", ui);
  const project = { ...folder, path: join(folder.path, "apps/web") };
  expect(choose(project)).toMatchObject({ code: "CSS" });
});

test("a package next to other apps has no useClient", () => {
  using folder = createSharedPackage({ vite: "8" });
  expect(choose(folder)).toMatchObject({
    value: { config: { useClient: false }, notes: [] },
  });
});

test("a later add can only repeat the import paths", () => {
  using folder = createProject("vite");
  const folders = { components: "src/ui", utils: "src/lib" };
  const first = choose(folder, { folders, imports: { components: "@/ui" } });
  if (!first.ok) throw new Error(first.message);
  folder.write("ariakit.json", formatConfig(first.value.config));
  expect(choose(folder, { imports: { components: "@/ui/" } })).toEqual({
    ok: true,
    value: { config: first.value.config, notes: [] },
  });
  expect(choose(folder, { imports: { components: "~/ui" } })).toEqual({
    ok: false,
    code: "CONFIG",
    message:
      "ariakit.json already has @/ui as the import path for components. To change it, write ~/ui there, and replace @/ui in your code.",
  });
  expect(choose(folder, { imports: { utils: "@/lib" } })).toEqual({
    ok: false,
    code: "CONFIG",
    message: "ariakit.json already has relative imports for utils.",
  });
});

test("other files in ui are no problem", () => {
  using folder = createProject("vite");
  folder.write("src/components/ui/card.tsx", "");
  // We have an example with this name, but no component.
  folder.write("src/components/ui/tabs.tsx", "");
  // We have a component with this name, but no stylesheet.
  folder.write("src/components/ui/separator.css", "");
  expect(choose(folder)).toMatchObject({
    value: { config: { folders: getFolders("src/components") }, notes: [] },
  });
});

test("the styles and the helpers follow the folder of the components", () => {
  using folder = createProject("vite");
  expect(
    choose(folder, { folders: { components: "./src/ui/" } }),
  ).toMatchObject({
    value: {
      config: {
        folders: {
          examples: "src/components",
          components: "src/ui",
          styles: "src/ui",
          utils: "src/ui/utils",
        },
      },
    },
  });
  const folders = {
    examples: "src/pages",
    components: "src/ui",
    styles: "src/styles",
    utils: "src/lib",
  };
  expect(choose(folder, { folders })).toMatchObject({
    value: { config: { folders } },
  });
});

test("the components can be in the folder of the project", () => {
  using folder = createProject("vite");
  for (const components of ["", ".", "./"]) {
    const folders = { components: ".", styles: ".", utils: "utils" };
    expect(choose(folder, { folders: { components } })).toMatchObject({
      value: { config: { folders } },
    });
  }
});

test.each([
  [{ folders: { components: "../ui" } }, "components"],
  [{ folders: { utils: "/tmp" } }, "utils"],
  [{ css: "..\\index.css" }, "css"],
])("refuses the path %j", (options, name) => {
  using folder = createProject("vite");
  const result = choose(folder, options);
  expect(result).toMatchObject({ ok: false, code: "REQUEST" });
  expect(!result.ok && result.message).toContain(`The path for ${name}`);
});

test("refuses one folder for the components and the helpers", () => {
  using folder = createProject("vite");
  const folders = { components: "src/ui", utils: "src/ui/" };
  expect(choose(folder, { folders })).toMatchObject({ code: "REQUEST" });
});

test("ariakit.json wins, and another path is an error", () => {
  using folder = createProject("vite");
  const folders = getFolders("src/components");
  const first = choose(folder);
  if (!first.ok) throw new Error(first.message);
  const config = { ...first.value.config, version: "2026-12-01" };
  folder.write("ariakit.json", formatConfig(config));
  // A new file of the person changes nothing any more.
  folder.write("src/components/ui/button.tsx", "");
  const value = { config, notes: [] };
  expect(choose(folder)).toEqual({ ok: true, value });
  const css = "./src/index.css";
  expect(choose(folder, { css, folders })).toEqual({ ok: true, value });
  expect(choose(folder, { css: "src/app.css" })).toEqual({
    ok: false,
    code: "CONFIG",
    message: "ariakit.json already has src/index.css as the stylesheet.",
  });
  expect(choose(folder, { folders: { utils: "src/lib" } })).toEqual({
    ok: false,
    code: "CONFIG",
    message:
      "ariakit.json already has src/components/ui/utils as the folder for utils.",
  });
});

test("without a stylesheet, or with more than one, the person chooses", () => {
  using folder = createProject("vite");
  folder.write("src/admin/admin.css", '@import "tailwindcss";');
  folder.write("dist/index.css", '@import "tailwindcss";');
  folder.write("vendor/acme/theme.css", '@import "tailwindcss";');
  folder.write("packages/ui/package.json", "{}");
  folder.write("packages/ui/index.css", '@import "tailwindcss";');
  const found = ["src/admin/admin.css", "src/index.css"];
  expect(choose(folder)).toEqual({
    ok: false,
    code: "CSS",
    message: `More than one stylesheet imports Tailwind CSS: ${found.join(", ")}.`,
    data: { found },
  });
  for (const css of found) {
    expect(choose(folder, { css })).toMatchObject({
      value: { config: { css } },
    });
  }
  // The search leaves this folder out.
  expect(choose(folder, { css: "dist/index.css" })).toMatchObject({ ok: true });

  expect(choose(folder, { css: "src/no.css" })).toMatchObject({
    code: "CSS",
    message: "There is no file src/no.css in the project.",
  });
  // The folder of the stylesheet, and not the stylesheet.
  expect(choose(folder, { css: "src" })).toEqual({
    ok: false,
    code: "CSS",
    message: "src is not a CSS file.",
    data: { found },
  });
  // `add` writes into it.
  for (const css of ["package.json", "./src/main.tsx", "src/index.css/"]) {
    expect(choose(folder, { css })).toMatchObject({ code: "CSS" });
  }
  folder.write("src/folder.css/a.txt", "");
  expect(choose(folder, { css: "src/folder.css" })).toMatchObject({
    message: "There is no file src/folder.css in the project.",
  });
  folder.write("src/OLD.CSS", '@import "tailwindcss";');
  expect(choose(folder, { css: "src/OLD.CSS" })).toMatchObject({ ok: true });
  // Another file can bring Tailwind CSS, such as one of a shared package.
  folder.write("src/other.css", '@import "@acme/ui/globals.css";');
  expect(choose(folder, { css: "src/other.css" })).toMatchObject({
    value: { config: { css: "src/other.css" } },
  });

  folder.write("src/admin/admin.css", "");
  folder.write("src/index.css", '/* @import "tailwindcss"; */');
  expect(choose(folder)).toEqual({
    ok: false,
    code: "CSS",
    message: "No stylesheet imports Tailwind CSS.",
    data: { found: [] },
  });
});

test("the path of the stylesheet must fit into ariakit.json", () => {
  using folder = createProject("vite");
  folder.write("src/index.css", "");
  folder.write("src/ada's.css", '@import "tailwindcss";');
  expect(choose(folder)).toMatchObject({
    code: "CSS",
    message:
      "The path of the stylesheet has a character that is not allowed: src/ada's.css",
  });
});

test("a folder with the name of a stylesheet is no stylesheet", () => {
  using folder = createProject("vite");
  folder.write("src/theme.css/a.txt", "");
  expect(choose(folder)).toMatchObject({
    value: { config: { css: "src/index.css" } },
  });
});

// The root user can open each folder.
test.skipIf(process.platform === "win32" || process.getuid?.() === 0)(
  "a folder that nobody can open is no problem",
  () => {
    using folder = createProject("vite");
    const path = join(folder.path, "database");
    mkdirSync(path, { mode: 0o000 });
    // Otherwise, nobody can remove the folder at the end of the test.
    using _access = { [Symbol.dispose]: () => chmodSync(path, 0o700) };
    expect(choose(folder)).toMatchObject({
      value: { config: { css: "src/index.css" } },
    });
  },
);

test("our classes do not work with a prefix", () => {
  using folder = createProject("vite");
  const css = "src/index.css";
  folder.write(css, '@import "tailwindcss" prefix(tw);');
  const failure = { ok: false, code: "REQUIREMENT" };
  expect(choose(folder)).toMatchObject(failure);
  expect(choose(folder, { css })).toMatchObject(failure);
});

test.each([
  '@import "tailwindcss";',
  '@import"tailwindcss";',
  "@import 'tailwindcss';",
  "@import url(tailwindcss);",
  '@import url("tailwindcss") layer(tailwind);',
  '@import "tailwindcss" source(none);',
  '@import "tailwindcss/index.css";',
  '@import "tailwindcss/utilities" layer(utilities);',
  '@import "tailwindcss/utilities.css"\n  layer(utilities) source("../src");',
  '@import "tailwindcss"',
])("finds %j", (text) => {
  const css = `@charset "utf-8";\n/* Mine. */\n${text}\n@import "./a.css";\n`;
  const expected = css.slice(0, css.indexOf(text) + text.length);
  // Without a semicolon, the import ends with the next one.
  if (!text.endsWith(";")) {
    expect(findTailwindImport(text)?.end).toBe(text.length);
    return;
  }
  expect(css.slice(0, findTailwindImport(css)?.end)).toBe(expected);
});

test.each([
  '@import "tailwindcss-animate";',
  '@import "tailwindcss/theme.css";',
  '@import "./tailwindcss.css";',
  '@reference "tailwindcss";',
  "@tailwind utilities;",
  '/* @import "tailwindcss"; */',
])("does not take %j", (text) => {
  expect(findTailwindImport(text)).toBeNull();
});

test("only the tsconfig.json with our folder counts", () => {
  using folder = createProject("vite");
  const endings = () => getEndings(folder.path, "src/components/ui");
  expect(endings()).toBe("keep");
  const app = folder.read("tsconfig.app.json");
  const setting = '"allowImportingTsExtensions": true,';
  expect(app).toContain(setting);
  // The one for vite.config.ts still has it.
  folder.write("tsconfig.app.json", app.replace(setting, ""));
  expect(endings()).toBe("remove");
  // The last one of several wins, and the file itself wins over them.
  folder.write("a.json", `{ "compilerOptions": { ${setting} } }`);
  folder.write("b.json", '{ "extends": ["./tsconfig.app.json", "./a"] }');
  folder.write("tsconfig.json", '{ "extends": "./b.json" }');
  expect(endings()).toBe("keep");
  folder.write(
    "tsconfig.json",
    '{ "extends": "./b.json", "compilerOptions": { "allowImportingTsExtensions": false } }',
  );
  expect(endings()).toBe("remove");
});

test.each([
  ["../src", true],
  ["./../src/", true],
  ["../src/**/*", true],
  ["../src/**/*.tsx", true],
  ["../**/*.tsx", true],
  ["../src/*/ui/butto?.tsx", true],
  ["../src/*", false],
  ["../**/*.ts", false],
  ["../source", false],
  ["../../src", false],
  ["src", false],
  ["**/*", false],
])("the include %s has the components: %s", (pattern, expected) => {
  using folder = createProject("vite");
  // A file without files of its own, as the template of Vite writes it.
  folder.write(
    "tsconfig.json",
    '{ "files": [], "references": [{ "path": "./app" }] }',
  );
  folder.write(
    "app/tsconfig.json",
    JSON.stringify({
      compilerOptions: { allowImportingTsExtensions: true },
      include: [pattern],
    }),
  );
  expect(getEndings(folder.path, "src/components/ui")).toBe(
    expected ? "keep" : "remove",
  );
});

test("takes the include of the tsconfig.json that it extends", () => {
  using folder = createProject("vite");
  folder.write(
    "tsconfig.json",
    '{ "files": [], "references": [{ "path": "./app" }] }',
  );
  folder.write(
    "app/tsconfig.json",
    '{ "extends": "../configs/typescript/base.json" }',
  );
  const writeBase = (include: string) =>
    folder.write(
      "configs/typescript/base.json",
      JSON.stringify({
        compilerOptions: { allowImportingTsExtensions: true },
        include: [include],
      }),
    );
  // It is the folder of the project, and not the one of this file.
  writeBase("${configDir}/../src");
  expect(getEndings(folder.path, "src/components/ui")).toBe("keep");
  writeBase("${configDir}/src");
  expect(getEndings(folder.path, "src/components/ui")).toBe("remove");
});

/** Two projects: the first one is for tools, and only it allows endings. */
function createToolsProject(tools: object) {
  const folder = createProject("vite");
  const compilerOptions = { allowImportingTsExtensions: true };
  folder.write(
    "tsconfig.json",
    '{ "files": [], "references": [{ "path": "./tools" }, { "path": "./tsconfig.app.json" }] }',
  );
  folder.write(
    "tools/tsconfig.json",
    JSON.stringify({ compilerOptions, ...tools }),
  );
  folder.write("tsconfig.app.json", '{ "include": ["src"] }');
  return folder;
}

// `tsc --listFilesOnly` gives the same results.
test.each([
  ["../src", true],
  ["../src/", true],
  ["../src/*", true],
  ["../src/**", true],
  ["../src/comp*", true],
  ["../**/ui", true],
  ["../**/*.tsx", true],
  ["../src/components/ui/button", false],
  ["../src/components/ui/*.ts", false],
  ["../**/*.test.tsx", false],
  ["src", false],
])("the exclude %s takes the components out: %s", (pattern, expected) => {
  using folder = createToolsProject({
    include: ["../**/*"],
    exclude: [pattern],
  });
  expect(getEndings(folder.path, "src/components/ui")).toBe(
    expected ? "remove" : "keep",
  );
});

test("takes the exclude of the tsconfig.json that it extends", () => {
  using folder = createToolsProject({
    extends: "../configs/base.json",
    include: ["../**/*"],
  });
  const endings = () => getEndings(folder.path, "src/components/ui");
  const writeBase = (exclude: string) =>
    folder.write("configs/base.json", JSON.stringify({ exclude: [exclude] }));
  writeBase("../src");
  expect(endings()).toBe("remove");
  writeBase("${configDir}/../src");
  expect(endings()).toBe("remove");
  writeBase("src");
  expect(endings()).toBe("keep");
  // An exclude of its own replaces the other one.
  writeBase("../src");
  const text = folder.read("tools/tsconfig.json");
  folder.write(
    "tools/tsconfig.json",
    JSON.stringify({ ...JSON.parse(text), exclude: [] }),
  );
  expect(endings()).toBe("keep");
});

test("without an include, a tsconfig.json has the files around it", () => {
  using folder = createToolsProject({});
  const endings = () => getEndings(folder.path, "src/components/ui");
  expect(endings()).toBe("remove");
  const setting = '"compilerOptions": { "allowImportingTsExtensions": true }';
  folder.write("tsconfig.json", `{ ${setting} }`);
  expect(endings()).toBe("keep");
  folder.write("tsconfig.json", `{ "extends": "./configs/base.json" }`);
  folder.write("configs/base.json", `{ ${setting} }`);
  expect(endings()).toBe("keep");
});

test("a broken tsconfig.json, or one that extends itself, is no error", () => {
  using folder = createProject("vite");
  folder.write("tsconfig.json", "{");
  expect(getEndings(folder.path, "src/components/ui")).toBe("remove");
  folder.write("tsconfig.json", '{ "extends": "./tsconfig.json" }');
  expect(getEndings(folder.path, "src/components/ui")).toBe("remove");
});
