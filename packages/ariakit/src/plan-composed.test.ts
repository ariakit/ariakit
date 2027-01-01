import { rmSync } from "node:fs";
import { join, posix } from "node:path";
import { describe, expect, test } from "vitest";
import { readConfig } from "./config.ts";
import { planAdd } from "./plan-add.ts";
import type { PlanAddOptions } from "./plan-add.ts";
import { readProject } from "./project.ts";
import type { Name, Plan } from "./protocol.ts";
import { getDocs } from "./requests.ts";
import { getSource, placeSource } from "./source.ts";
import { renameComponent } from "./test-utils/fixtures.ts";
import { linkFormatter } from "./test-utils/format-project.ts";
import { createProject, readAll } from "./test-utils/project.ts";
import type { TestFolder } from "./test-utils/project.ts";
import { startSignedInServer } from "./test-utils/sign-in.ts";
import { planUpdate } from "./update.ts";
import type { PlanUpdateOptions } from "./update.ts";

const folder = "src/components/ui";
const button = `${folder}/button.tsx`;

/**
 * The files that a stylesheet of the project imports, but that are not there.
 */
function findMissingStyles(project: TestFolder) {
  const files = readAll(project);
  return Object.entries(files).flatMap(([path, text]) => {
    if (!path.endsWith(".css")) return [];
    const imports = text.matchAll(/^@import "(\.[^"]+)"/gm);
    return Array.from(imports, ([, target = ""]) =>
      posix.join(posix.dirname(path), target),
    ).filter((target) => files[target] == null);
  });
}

function apply(project: TestFolder, { write, remove }: Plan) {
  for (const { path, text } of write) {
    project.write(path, text);
  }
  for (const { path } of remove) {
    rmSync(join(project.path, path));
  }
  expect(findMissingStyles(project)).toEqual([]);
}

type AddParams = Partial<Omit<PlanAddOptions, "names" | "project">>;

function runAdd(project: TestFolder, names: Name[], params: AddParams = {}) {
  return planAdd({ client: "cli", ...params, names, project: project.path });
}

/** Adds components to a project, and returns the plan. */
async function add(project: TestFolder, names: Name[], params?: AddParams) {
  const result = await runAdd(project, names, params);
  if (!result.ok) throw new Error(result.message);
  apply(project, result.value);
  return result.value;
}

async function update(
  project: TestFolder,
  params: Partial<Omit<PlanUpdateOptions, "project">> = {},
) {
  const result = await planUpdate({
    client: "cli",
    ...params,
    project: project.path,
  });
  if (!result.ok) throw new Error(result.message);
  apply(project, result.value);
  return result.value;
}

function edit(project: TestFolder, path: string, from: string, to: string) {
  const text = project.read(path);
  if (!text.includes(from)) throw new Error(`${path} has no ${from}`);
  project.write(path, text.replace(from, to));
}

function getComponents(project: TestFolder) {
  const config = readConfig(project.path);
  return config.ok ? config.value?.components : undefined;
}

/** The files of the project in the folder of the components. */
function getFiles(project: TestFolder) {
  return Object.keys(readAll(project))
    .filter((path) => path.startsWith(`${folder}/`))
    .map((path) => path.slice(folder.length + 1))
    .sort();
}

describe("a new project", () => {
  test("gets only the code that its components need", async () => {
    await using _context = await startSignedInServer();
    using project = createProject("vite");
    const plan = await add(project, ["ui/button"]);
    expect(getFiles(project)).toEqual(["button.css", "button.tsx", "ui.css"]);
    expect(project.read(button)).toContain(`export const button = cv({
  class: [
    "ui-frame border",
    "ui-control",
    // Touch screens need a larger target.
    "touch-manipulation select-none",
    "ui-button",
    "font-medium",
  ],`);
    expect(project.read("ariakit.json")).toMatchInlineSnapshot(`
      "{
        "format": 1,
        "version": "2026-12-15",
        "css": "src/index.css",
        "folders": {
          "examples": "src/components",
          "components": "src/components/ui",
          "styles": "src/components/ui"
        },
        "endings": "keep",
        "useClient": false,
        "components": [
          "button"
        ]
      }
      "
    `);
    expect(plan).toMatchObject({
      kept: [],
      notes: [],
      needs: { clava: "^0.7.5", "@ariakit/tailwind": "^0.3.0" },
    });
  });

  test("has our imports and our theme at the start of its stylesheet", async () => {
    await using _context = await startSignedInServer();
    using project = createProject("vite");
    const path = "src/index.css";
    project.write(path, '@import "tailwindcss";\n\nbody {\n  color: red;\n}\n');
    await add(project, ["ui/button"]);
    expect(project.read(path)).toMatchInlineSnapshot(`
      "@import "tailwindcss";
      @import "./components/ui/ui.css";
      @import "./components/ui/button.css";

      /* With default, the values of your own theme win. */
      @theme default {
        --color-brand: oklch(56.7% 0.15 248);
      }

      body {
        @apply antialiased;
      }

      body {
        color: red;
      }
      "
    `);
    expect(project.read(`${folder}/ui.css`)).toMatch(
      /^@import "@ariakit\/tailwind";\n@source "\.";\n@source "\.\.";\n/,
    );
    // The theme belongs to the person now.
    edit(project, path, "oklch(56.7% 0.15 248)", "hotpink");
    await add(project, ["ui/input"]);
    const css = project.read(path);
    expect(css.match(/@theme/g)).toHaveLength(1);
    expect(css).toContain("--color-brand: hotpink;");
    expect(css.match(/^@import.*$/gm)).toEqual([
      '@import "tailwindcss";',
      '@import "./components/ui/ui.css";',
      '@import "./components/ui/control.css";',
      '@import "./components/ui/button.css";',
      '@import "./components/ui/input.css";',
    ]);
  });

  test("its stylesheet is the same after one add or two", async () => {
    await using _context = await startSignedInServer();
    using project = createProject("vite");
    using other = createProject("vite");
    // The button takes code out of the file of the dialog, which then comes
    // after the one of the input.
    await add(project, ["ui/dialog", "ui/input"]);
    await add(project, ["ui/button"]);
    await add(other, ["ui/dialog", "ui/input", "ui/button"]);
    const path = "src/index.css";
    expect(project.read(path)).toBe(other.read(path));
  });

  test("the theme has the format of the project, and comes once", async () => {
    await using _context = await startSignedInServer();
    using project = createProject("vite");
    const packageJson = JSON.parse(project.read("package.json"));
    packageJson.devDependencies.prettier = "*";
    project.write("package.json", JSON.stringify(packageJson));
    linkFormatter(project.path, "prettier");
    project.write(".prettierrc", '{ "useTabs": true }');
    const path = "src/index.css";
    project.write(path, '@import "tailwindcss";\n\na {\n    color: red;\n}\n');
    await add(project, ["ui/button"]);
    const css = project.read(path);
    expect(css).toContain("\n\t--color-brand: oklch(56.7% 0.15 248);\n");
    // The rules of the person stay as they are.
    expect(css).toContain("a {\n    color: red;\n}\n");
    // Somebody starts again without `ariakit.json`.
    rmSync(join(project.path, "ariakit.json"));
    for (const file of getFiles(project)) {
      rmSync(join(project.path, folder, file));
    }
    await add(project, ["ui/button"]);
    expect(project.read(path)).toBe(css);
  });

  test("an example can import the style recipe of a component", async () => {
    await using _context = await startSignedInServer({ plus: true });
    using project = createProject("vite");
    const { items } = await add(project, ["input/labeled"]);
    const example = "src/components/input-labeled-example.tsx";
    expect(items).toMatchObject([{ name: "input/labeled", example }]);
    expect(project.read(example)).toContain(
      'import { frame } from "./ui/frame.tsx";',
    );
    expect(project.read(`${folder}/frame.tsx`)).toContain("export const frame");
    expect(getComponents(project)).toEqual(["frame", "input"]);
    // An agent gets the components, but not the example.
    using other = createProject("vite");
    const plan = await add(other, ["input/labeled"], {
      client: "mcp",
      css: "src/index.css",
      folders: { components: folder },
      useClient: false,
    });
    expect(plan.write.map(({ path }) => path)).not.toContain(example);
    expect(getFiles(other)).toEqual(getFiles(project));
  });

  test("a helper for the server belongs to the person", async () => {
    await using _context = await startSignedInServer();
    using project = createProject("vite");
    await add(project, ["frame/greeting"]);
    const helper = `${folder}/greeting.server.ts`;
    // Nothing for the browser can be in it.
    expect(project.read(helper)).not.toContain('from "./');
    edit(project, helper, "Hello", "Welcome");
    const text = project.read(helper);
    const { kept } = await add(project, ["frame/welcome"]);
    expect(kept).toEqual([helper]);
    expect(project.read(helper)).toBe(text);
    expect(project.read("src/components/frame-welcome-example.tsx")).toContain(
      'from "./ui/greeting.server.ts"',
    );
    // Before the first `add`, it is a file of somebody else.
    using other = createProject("vite");
    other.write(helper, "export {};\n");
    expect(await runAdd(other, ["frame/greeting"])).toMatchObject({
      code: "EXISTS",
    });
  });

  test("uses the import path of the person in each file", async () => {
    await using _context = await startSignedInServer();
    using project = createProject("vite");
    await add(project, ["ui/button", "ui/input"], {
      folders: { components: folder },
      imports: { components: "@/components/ui" },
    });
    const text = project.read(button);
    expect(text).toContain('from "@/components/ui/control";');
    const config = JSON.parse(project.read("ariakit.json"));
    expect(config.imports).toEqual({ components: "@/components/ui" });
  });

  test('starts the files that need it with "use client"', async () => {
    await using _context = await startSignedInServer();
    using project = createProject("next");
    await add(project, ["ui/button", "ui/input"]);
    const read = (name: string) => project.read(`components/ui/${name}`);
    expect(read("button.tsx")).toMatch(/^"use client";\n\nimport /);
    // The server can use this one too.
    expect(read("control.ts")).toMatch(/^import /);
  });
});

describe("a later add", () => {
  test("moves the shared code to a file for both", async () => {
    await using _context = await startSignedInServer();
    using project = createProject("vite");
    await add(project, ["ui/button"]);
    const { write, kept } = await add(project, ["ui/input"]);
    expect(kept).toEqual([]);
    expect(write.map(({ path }) => path)).toContain(button);
    expect(project.read(button)).toContain(`export const button = cv({
  extend: [control],
  class: ["ui-button", "font-medium"],`);
    expect(getFiles(project)).toEqual([
      "button.css",
      "button.tsx",
      "control.css",
      "control.ts",
      "input.css",
      "input.tsx",
      "ui.css",
    ]);
    // The same files come from one add with both.
    using other = createProject("vite");
    await add(other, ["ui/input", "ui/button"]);
    expect(readAll(other)).toEqual(readAll(project));
    // And there is nothing to add again.
    expect(await add(project, ["ui/button"])).toMatchObject({
      write: [],
      remove: [],
      kept: [],
    });
  });

  test("keeps the components that came along", async () => {
    await using _context = await startSignedInServer();
    using project = createProject("vite");
    const { notes } = await add(project, ["ui/button", "ui/card"]);
    expect(getComponents(project)).toEqual(["button", "card", "frame"]);
    expect(notes).toEqual([
      {
        code: "BROUGHT",
        message: "Their files also have ui/frame, which you can use too.",
      },
    ]);
    expect(project.read(`${folder}/frame.tsx`)).toContain(
      "export function Frame(",
    );
    const { notes: later } = await add(project, ["ui/input"]);
    expect(later).toEqual([]);
    expect(getComponents(project)).toEqual([
      "button",
      "card",
      "frame",
      "input",
    ]);
    expect(project.read(`${folder}/frame.tsx`)).toContain(
      "export function Frame(",
    );
  });

  test("brings a file back that the person deleted", async () => {
    await using _context = await startSignedInServer();
    using project = createProject("vite");
    await add(project, ["ui/button"]);
    const text = project.read(button);
    rmSync(join(project.path, button));
    await add(project, ["ui/button"]);
    expect(project.read(button)).toBe(text);
  });

  test("stops for a file of somebody else", async () => {
    await using _context = await startSignedInServer();
    using project = createProject("vite");
    await add(project, ["ui/button"]);
    project.write(`${folder}/control.ts`, "export {};\n");
    const before = readAll(project);
    expect(await runAdd(project, ["ui/input"])).toMatchObject({
      code: "EXISTS",
      data: { paths: [`${folder}/control.ts`] },
    });
    expect(readAll(project)).toEqual(before);
  });

  test("stops when the project has a component that nobody can get", async () => {
    await using _context = await startSignedInServer();
    using project = createProject("vite");
    await add(project, ["ui/button"]);
    edit(project, "ariakit.json", '"button"', '"button",\n    "secret"');
    const result = await runAdd(project, ["ui/input"]);
    expect(result).toMatchObject({
      code: "PLUS",
      message:
        "This project has ui/secret, which needs Ariakit Plus, or is in no version of ours. All components can share code, so only a person who can get each of them can change them here.",
    });
  });
});

describe("code that the person edited", () => {
  const shadow = ['"font-medium"', '"font-medium shadow-sm"'] as const;
  // The class next to it moves out of the button.
  const uppercase = ['"ui-control"', '"ui-control uppercase"'] as const;

  test("needs an answer when it must come apart", async () => {
    await using _context = await startSignedInServer();
    using project = createProject("vite");
    await add(project, ["ui/button"]);
    edit(project, button, ...shadow);
    const before = readAll(project);
    expect(await runAdd(project, ["ui/input"])).toMatchObject({
      ok: false,
      code: "EDITED",
      message: `ui/input needs code from button, which you changed (1 line in ${button}).`,
      data: {
        names: ["ui/input"],
        edited: [{ name: "button", path: button, changedLines: 1, fits: true }],
      },
    });
    expect(readAll(project)).toEqual(before);
  });

  test("stays whole with keep, also after more adds", async () => {
    await using _context = await startSignedInServer();
    using project = createProject("vite");
    await add(project, ["ui/button"]);
    edit(project, button, ...shadow);
    const { notes, kept } = await add(project, ["ui/input"], {
      edited: "keep",
    });
    const text = project.read(button);
    expect(text).toContain(`    "ui-control",
    // Touch screens need a larger target.
    "touch-manipulation select-none",
    "ui-button",
    "font-medium shadow-sm",
  ],`);
    // Both files use the helper, and it has no edit.
    expect(text).toContain('import { getSpacing } from "./ui.ts";');
    expect(notes).toEqual([
      {
        code: "EDITED",
        path: button,
        message: `You changed button in ${button}, so it stayed whole, and other files have their own copy of the shared code.`,
      },
    ]);
    expect(kept).toEqual([button]);
    expect(JSON.parse(project.read("ariakit.json")).whole).toEqual({
      "styles/button.ts#button": [
        "styles/control.ts#control",
        "styles/frame.ts#frame",
      ],
    });
    // Nobody asks again, because the button is not a part of this any more.
    await add(project, ["ui/card"]);
    expect(project.read(button)).toContain('"font-medium shadow-sm"');
    expect(project.read(button)).toContain('"ui-control"');
  });

  test("stays whole with an own import, and no note says that it moved", async () => {
    await using _context = await startSignedInServer();
    using project = createProject("vite");
    await add(project, ["ui/button"]);
    const importStart = "import { cv, splitProps } from ";
    edit(
      project,
      button,
      `${importStart}"clava"`,
      `${importStart}"@/lib/clava"`,
    );
    edit(project, button, "$p: 2,", "$p: 3,");
    // These two share a file with the code that the button has a copy of.
    const names: Name[] = ["ui/input", "ui/select"];
    const { notes, kept } = await add(project, names, { edited: "keep" });
    expect(getFiles(project)).toContain("control.ts");
    expect(project.read(button)).not.toContain("extend: ");
    expect(kept).toContain(button);
    expect(notes.map(({ code }) => code)).not.toContain("UNUSED");
  });

  test("comes apart with split, and keeps the edit", async () => {
    await using _context = await startSignedInServer();
    using project = createProject("vite");
    await add(project, ["ui/button"]);
    edit(project, button, ...shadow);
    const { notes, kept } = await add(project, ["ui/input"], {
      edited: "split",
    });
    expect(project.read(button)).toContain('"font-medium shadow-sm"');
    expect(project.read(button)).toContain("extend: [control],");
    expect(kept).toEqual([button]);
    expect(notes).toMatchObject([
      {
        code: "EDITED",
        message: `You changed button in ${button}. The code that it shares now moved to other files, and the change is still there.`,
      },
    ]);
    expect(project.read("ariakit.json")).not.toContain("whole");
  });

  test("comes apart for an agent, which tells the user", async () => {
    await using _context = await startSignedInServer({ plus: true });
    using project = createProject("vite");
    await add(project, ["ui/button"]);
    edit(project, button, ...shadow);
    const { notes } = await add(project, ["ui/input"], { client: "mcp" });
    expect(project.read(button)).toContain("extend: [control],");
    expect(notes[0]?.message).toBe(
      `The user changed button in ${button}. The code that it shares now moved to other files, and the change is still there. Tell the user.`,
    );
  });

  test("stays whole without a question when the edit has no other place", async () => {
    await using _context = await startSignedInServer();
    for (const edited of [undefined, "keep", "split"] as const) {
      using project = createProject("vite");
      await add(project, ["ui/button"]);
      edit(project, button, ...uppercase);
      const { notes } = await add(project, ["ui/input"], { edited });
      const text = project.read(button);
      expect(text).toContain('"ui-control uppercase"');
      expect(text).not.toContain("extend: ");
      expect(notes).toMatchObject([
        {
          message: `You changed button in ${button}, and the change has no other place, so it stayed whole, and other files have their own copy of the shared code.`,
        },
      ]);
    }
  });

  test("goes with a helper that moves to another file", async () => {
    await using _context = await startSignedInServer();
    using project = createProject("vite");
    await add(project, ["ui/button"]);
    // The helper needs an import of the person, and a constant next to it.
    edit(project, button, "/** The value", "const BASE = 2;\n\n/** The value");
    edit(
      project,
      button,
      "`--spacing(${value})`",
      "track(`--spacing(${value * BASE})`)",
    );
    edit(
      project,
      button,
      "import ",
      'import { track } from "../track";\nimport ',
    );
    const { kept } = await add(project, ["ui/input"]);
    const control = project.read(`${folder}/control.ts`);
    expect(control).toContain("track(`--spacing(${value * BASE})`)");
    expect(control).toContain('import { track } from "../track";');
    expect(control).toContain("const BASE = 2;");
    // The button imports this file, so it cannot be the other way round too.
    expect(control).not.toContain("./button");
    expect(project.read(button)).not.toContain("BASE");
    expect(project.read(button)).not.toContain('"../track"');
    // Nothing of the person is left in the button.
    expect(kept).toEqual([`${folder}/control.ts`]);
  });

  test.each([
    {
      name: "old code in a comment",
      from: "/** The value",
      to: "/*\nexport const oldSpacing = 2;\n*/\n/** The value",
      expected: "export function getSpacing(value: number | string) {",
    },
    {
      name: "overloads",
      from: "function getSpacing(value: number | string) {",
      to: `function getSpacing(value: number): string;
function getSpacing(value: string): string;
function getSpacing(value: number | string) {`,
      expected: `export function getSpacing(value: number): string;
export function getSpacing(value: string): string;
export function getSpacing(value: number | string) {`,
    },
  ])("a helper with $name gets its export", async ({ from, to, expected }) => {
    await using _context = await startSignedInServer();
    using project = createProject("vite");
    await add(project, ["ui/button"]);
    edit(project, button, from, to);
    edit(project, button, '"font-medium"', '"font-bold"');
    await add(project, ["ui/input"], { edited: "keep" });
    expect(project.read(button)).toContain("import { getSpacing } from");
    expect(project.read(`${folder}/ui.ts`)).toContain(expected);
  });

  test("a function and its namespace can have one name", async () => {
    await using _context = await startSignedInServer();
    using project = createProject("vite");
    await add(project, ["ui/button"]);
    const code = `export function Toolbar() {}

export const gap = 2;

export namespace Toolbar {
  export const size = 1;
}
`;
    project.write(button, `${project.read(button)}\n${code}`);
    await add(project, ["ui/input"]);
    expect(project.read(button)).toContain(code);
  });

  test("keeps the own code of the person in its file", async () => {
    await using _context = await startSignedInServer();
    using project = createProject("vite");
    await add(project, ["ui/button"]);
    const own = `
/** Ours. */
export function SaveButton() {
  return <Button onClick={save}>Save</Button>;
}
`;
    project.write(
      button,
      `import { save } from "../save.ts";\n${project.read(button)}${own}`,
    );
    await add(project, ["ui/input"]);
    const text = project.read(button);
    expect(text).toContain(own);
    expect(text).toContain('import { save } from "../save.ts";');
    expect(text).toContain("extend: [control],");
  });

  test("can use a helper of ours that is now private in another file", async () => {
    await using _context = await startSignedInServer();
    using project = createProject("vite");
    await add(project, ["ui/button"]);
    const own = `
export const gap = getSpacing(2);
`;
    project.write(button, `${project.read(button)}${own}`);
    await add(project, ["ui/input"]);
    const control = project.read(`${folder}/control.ts`);
    expect(control).toContain("export function getSpacing(");
    const text = project.read(button);
    expect(text).toContain(
      'import { control, getSpacing } from "./control.ts";',
    );
    expect(text).toContain(own);
  });

  test("stays whole when the person deleted what moves out", async () => {
    await using _context = await startSignedInServer();
    using project = createProject("vite");
    await add(project, ["ui/button"]);
    edit(project, button, "    $p: 2,\n", "");
    const { notes } = await add(project, ["ui/input"], { edited: "split" });
    expect(project.read(button)).not.toContain("$p: 2,");
    expect(project.read(button)).not.toContain("extend: ");
    expect(notes[0]?.message).toContain("so it stayed whole");
  });

  test("keeps each import that leads to a module of the person", async () => {
    await using _context = await startSignedInServer();
    using project = createProject("vite");
    await add(project, ["ui/button"]);
    edit(
      project,
      button,
      'import { cv, splitProps } from "clava";',
      `// The wrapper of our team.
import { cv, splitProps } from "@/lib/clava";
import { Button as LegacyButton } from "@/legacy/button";
import { button as acmeButton } from "@acme/button";`,
    );
    const own = `
export function OldButton() {
  return <LegacyButton {...acmeButton} />;
}
`;
    project.write(button, `${project.read(button)}${own}`);
    const { notes } = await add(project, ["ui/input"]);
    const text = project.read(button);
    expect(text).toContain('import { control } from "./control.ts";');
    expect(notes.filter(({ code }) => code === "UNUSED")).toEqual([
      {
        code: "UNUSED",
        path: button,
        message: `Our code that used your cv in ${button} is in another file now, and uses the one in ${folder}/control.ts. To use yours again, change it there.`,
      },
    ]);
    expect(text).toContain(
      '// The wrapper of our team.\nimport { cv, splitProps } from "@/lib/clava";',
    );
    expect(text).not.toContain('import { cv, splitProps } from "clava";');
    expect(text).toContain(
      'import { Button as LegacyButton } from "@/legacy/button";',
    );
    expect(text).toContain(
      'import { button as acmeButton } from "@acme/button";',
    );
    expect(text).toContain(own);
  });

  test("keeps a list of exports of the person", async () => {
    await using _context = await startSignedInServer();
    using project = createProject("vite");
    await add(project, ["ui/button"]);
    edit(project, button, "export function Button(", "function Button(");
    edit(project, button, "export interface B", "interface B");
    const list = "\nexport { Button, type ButtonProps };\n";
    project.write(button, `${project.read(button)}${list}`);
    await add(project, ["ui/input"]);
    const text = project.read(button);
    expect(text).toContain("\ninterface ButtonProps");
    expect(text).toContain("extend: [control]");
    expect(text).toContain("\nfunction Button(");
    expect(text).toContain(list);
  });

  test("imports a value for the own code of the person", async () => {
    await using _context = await startSignedInServer();
    using project = createProject("vite");
    await add(project, ["ui/card", "ui/button"]);
    const card = `${folder}/card.tsx`;
    // The card needs only a style recipe, and the person a type and a value.
    const own = `
export type OwnProps = FrameProps;
export const fancy = cv({ extend: [frame], class: "fancy" });
`;
    edit(
      project,
      card,
      "import ",
      'import type { FrameProps } from "./frame.tsx";\nimport ',
    );
    project.write(card, `${project.read(card)}${own}`);
    await add(project, ["ui/input"]);
    const text = project.read(card);
    expect(text).toContain(own);
    expect(text).toMatch(
      /import type \{[^}]*FrameProps[^}]*\} from "\.\/frame/,
    );
    expect(text).toMatch(/import \{[^}]*\bframe\b[^}]*\} from "\.\/frame/);
  });

  test("still exports what the person exported from a file", async () => {
    await using _context = await startSignedInServer();
    using project = createProject("vite");
    await add(project, ["ui/button"]);
    edit(
      project,
      button,
      "function getSpacing(",
      "export function getSpacing(",
    );
    await add(project, ["ui/input"]);
    expect(project.read(button)).toContain(
      'export { getSpacing } from "./control.ts";',
    );
    expect(project.read(`${folder}/control.ts`)).toContain(
      "export function getSpacing(",
    );
    // Nothing uses the name in the old file.
    expect(project.read(button)).not.toMatch(/import .*getSpacing/);
    // It moves again, and the file follows it.
    await add(project, ["ui/card"]);
    const [target = ""] = getFiles(project).filter((path) =>
      /^(?:export )?function getSpacing\(/m.test(
        project.read(`${folder}/${path}`),
      ),
    );
    expect(target).not.toBe("button.tsx");
    expect(project.read(button)).toContain(
      `export { getSpacing } from "./${target}";`,
    );
    expect(project.read(`${folder}/${target}`)).toContain(
      "export function getSpacing(",
    );
  });

  test("still exports the own code of the person from a file", async () => {
    await using _context = await startSignedInServer();
    using project = createProject("vite");
    await add(project, ["ui/button"]);
    edit(
      project,
      button,
      "function getSpacing(value: number | string) {",
      `function getSpacing(value: number | string) {
  if (value === "brand") return brandSpacing;`,
    );
    edit(
      project,
      button,
      "/** The styles of a button. */",
      `/** The space of our brand. */ export const brandSpacing = "10px";

/** The styles of a button. */`,
    );
    await add(project, ["ui/input"], { edited: "split" });
    const text = project.read(button);
    expect(text).toContain('export { brandSpacing } from "./control.ts";');
    expect(text).not.toMatch(/import .*brandSpacing/);
    expect(project.read(`${folder}/control.ts`)).toContain(
      'export const brandSpacing = "10px";',
    );
  });

  test("exports again what a new component needs", async () => {
    await using _context = await startSignedInServer();
    using project = createProject("vite");
    await add(project, ["ui/button", "ui/input"]);
    const control = `${folder}/control.ts`;
    edit(project, control, "export const control =", "const controlStyles =");
    for (const path of [button, `${folder}/input.tsx`]) {
      project.write(
        path,
        project
          .read(path)
          .replaceAll("control }", "controlStyles }")
          .replaceAll("[control]", "[controlStyles]"),
      );
    }
    edit(project, control, "const controlStyles", "export const controlStyles");
    await add(project, ["ui/select"]);
    // The select needs our name, and the others have the one of the person.
    expect(project.read(control)).toContain("export const controlStyles =");
    expect(project.read(control)).toContain("export const control =");
    expect(project.read(button)).toContain("import { controlStyles }");
  });

  test("goes with a helper that the person gave another name", async () => {
    await using _context = await startSignedInServer();
    using project = createProject("vite");
    await add(project, ["ui/select"]);
    const select = `${folder}/select.tsx`;
    project.write(
      select,
      project.read(select).replaceAll("getSpacing", "getMySpacing"),
    );
    await add(project, ["ui/input"], { edited: "split" });
    const control = project.read(`${folder}/control.ts`);
    expect(control).toContain("function getMySpacing(");
    expect(control).toContain('"--frame-padding": getMySpacing(value)');
    // The select imports this file, so it cannot be the other way round too.
    expect(control).not.toContain("./select");
    expect(project.read(select)).not.toContain("getMySpacing");
  });

  test("stops when the code of the person has another meaning there", async () => {
    await using _context = await startSignedInServer();
    using project = createProject("vite");
    await add(project, ["ui/select"]);
    const select = `${folder}/select.tsx`;
    // Our new file of this code imports `cv` from the package.
    edit(project, select, "import { cv, ", "import { ");
    const own = 'import { cv } from "@/lib/clava";\n';
    project.write(select, own + project.read(select));
    edit(project, select, '"ui-control",', '"my-control",');
    const before = readAll(project);
    expect(
      await runAdd(project, ["ui/input"], { edited: "split" }),
    ).toMatchObject({
      code: "CONFIG",
      message: `${folder}/control.ts would have cv twice, because our code that uses yours from ${select} goes there. Rename yours in ${select}, and its uses, first.`,
    });
    expect(readAll(project)).toEqual(before);
    // An alias has only one meaning.
    edit(project, select, "import { cv }", "import { cv as myCv }");
    edit(project, select, "control = cv(", "control = myCv(");
    await add(project, ["ui/input"], { edited: "split" });
    expect(project.read(`${folder}/control.ts`)).toContain(
      'import { cv as myCv } from "@/lib/clava";',
    );
  });

  test("exports the name of a default export that a new component needs", async () => {
    await using context = await startSignedInServer();
    context.server.latest = "2026-12-01";
    using project = createProject("vite");
    await add(project, ["ui/note", "ui/badge"]);
    const helpers = `${folder}/ui.ts`;
    edit(
      project,
      helpers,
      "export function getTitle",
      "export default function getTitle",
    );
    for (const path of ["note", "badge"]) {
      edit(project, `${folder}/${path}.tsx`, "{ getTitle }", "getTitle");
    }
    await add(project, ["ui/tip"]);
    const text = project.read(helpers);
    expect(text).toContain("export default function getTitle(");
    expect(text).toContain("export { getTitle };");
    // Only one time.
    context.server.latest = "2026-12-15";
    await add(project, ["ui/card"]);
    expect(project.read(helpers)).toBe(text);
  });

  test("takes a constant of the person along with our code", async () => {
    await using _context = await startSignedInServer();
    using project = createProject("vite");
    await add(project, ["ui/select"]);
    const select = `${folder}/select.tsx`;
    const start = "/** What each control has, such as a button or an input. */";
    const own = 'const tone = "calm";\n\nexport const brand = `my-${tone}`;\n';
    edit(project, select, start, `${own}\n${start}`);
    edit(
      project,
      select,
      '    "ui-control",\n',
      '    "ui-control",\n    brand,\n',
    );
    const source = project.read(select);
    await add(project, ["ui/input"], { edited: "split" });
    const control = project.read(`${folder}/control.ts`);
    expect(control).toContain(own);
    expect(control.indexOf(own)).toBeLessThan(control.indexOf("control = cv("));
    // The files must not import each other, because one of them would not load.
    expect(control).not.toContain("./select");
    expect(project.read(select)).not.toContain("const brand");
    expect(project.read(select)).toMatch(
      /export \{ brand \} from "\.\/control(?:\.ts)?";/,
    );

    using other = createProject("vite");
    await add(other, ["ui/select"]);
    other.write(select, source.replace('"calm"', 'getTone() ?? "calm"'));
    const before = readAll(other);
    expect(
      await runAdd(other, ["ui/input"], { edited: "split" }),
    ).toMatchObject({
      code: "CONFIG",
      message: `${folder}/control.ts would import tone from ${select}, and ${select} needs ${folder}/control.ts too, so the app could not load. Move that code to a file of your own, or use it in another place, first.`,
    });
    expect(readAll(other)).toEqual(before);
  });

  test("a moved helper keeps the attributes of its import", async () => {
    await using _context = await startSignedInServer();
    using project = createProject("vite");
    await add(project, ["ui/button"]);
    const line = 'import tokens from "./tokens.json" with { type: "json" };';
    project.write(`${folder}/tokens.json`, "{}");
    edit(project, button, "return typeof", "return tokens.brand ?? typeof");
    project.write(button, `${line}\n${project.read(button)}`);
    await add(project, ["ui/input"], { edited: "split" });
    const control = project.read(`${folder}/control.ts`);
    expect(control).toContain("tokens.brand ??");
    expect(control).toContain(line);
  });

  test("stops when elements would go to a file without them", async () => {
    await using _context = await startSignedInServer();
    using project = createProject("vite");
    await add(project, ["ui/button"]);
    edit(
      project,
      button,
      "return typeof",
      "if (!value) return <b />;\n  return typeof",
    );
    const result = await runAdd(project, ["ui/input"], { edited: "split" });
    expect(result).toMatchObject({
      code: "CONFIG",
      message: `${folder}/control.ts would have the JSX of getSpacing, which works only in a file with the ending .tsx. Move this JSX to a component of your own first.`,
    });
  });

  test("a file with a syntax error stops the command", async () => {
    await using _context = await startSignedInServer();
    using project = createProject("vite");
    await add(project, ["ui/button"]);
    project.write(button, `${project.read(button)}\nconst a = {\n`);
    const before = readAll(project);
    expect(await runAdd(project, ["ui/input"])).toMatchObject({
      ok: false,
      code: "CONFIG",
      message: expect.stringContaining(`${button} has a syntax error in line`),
    });
    expect(readAll(project)).toEqual(before);
  });

  test("stops when the person has a name that our new code needs", async () => {
    await using _context = await startSignedInServer();
    using project = createProject("vite");
    await add(project, ["ui/button"]);
    const own = "\nexport const control = 2;\n";
    project.write(button, `${project.read(button)}${own}`);
    const before = readAll(project);
    expect(await runAdd(project, ["ui/input"])).toMatchObject({
      code: "CONFIG",
      message: `${button} would have control twice, because our new code needs the same name there. Rename what is there now, and its uses, first.`,
    });
    expect(readAll(project)).toEqual(before);
    edit(project, button, "const control = 2", "const myControl = 2");
    await add(project, ["ui/input"]);
    expect(project.read(button)).toContain("export const myControl = 2;");
    expect(project.read(button)).toContain('from "./control');
  });

  test("keeps the import that the person has in place of our helper", async () => {
    await using context = await startSignedInServer();
    context.server.latest = "2026-12-01";
    using project = createProject("vite");
    await add(project, ["ui/note"]);
    const note = `${folder}/note.tsx`;
    const own = 'import { getTone } from "@/lib/tone";';
    const [helper = ""] =
      /function getTone\([\s\S]*?\n\}\n/.exec(project.read(note)) ?? [];
    expect(helper).toContain("isUrgent");
    edit(project, note, helper, "");
    project.write(note, `${own}\n${project.read(note)}`);
    // The helper `getTitle` goes to another file, so this file changes.
    await add(project, ["ui/badge"]);
    const text = project.read(note);
    expect(text).toContain(own);
    expect(text).toContain("getTitle } from");
    expect(text).not.toContain("function getTone(");
  });

  test("brings all of our code back that other code of ours needs", async () => {
    await using _context = await startSignedInServer();
    using project = createProject("vite");
    await add(project, ["ui/tip"]);
    const tip = `${folder}/tip.tsx`;
    // One of these helpers needs the other one.
    const helpers = project
      .read(tip)
      .match(/(?:\/\/.*\n|\/\*\*.*\n)?function get\w+\([\s\S]*?\n\}\n/g);
    expect(helpers).toHaveLength(2);
    for (const helper of helpers ?? []) {
      edit(project, tip, helper, "");
    }
    const own = 'import { getTipTone, getToneName } from "@/lib/tone";\n';
    project.write(tip, own + project.read(tip));
    await add(project, ["ui/select"]);
    expect(project.read(tip)).toContain('getToneName } from "@/lib/tone";');
    const text = project.read(`${folder}/ui.ts`);
    expect(text).toContain("function getTipTone(");
    expect(text).toContain("export function getToneName(");
  });

  test("tells when our shared code does not use the code of the person", async () => {
    await using _context = await startSignedInServer();
    using project = createProject("vite");
    await add(project, ["ui/button"]);
    const [helper = ""] =
      /\/\*\*[^/]*\*\/\nfunction getSpacing\([\s\S]*?\n\}\n/.exec(
        project.read(button),
      ) ?? [];
    edit(project, button, helper, "");
    const own = 'import { getSpacing } from "@/lib/spacing";\n';
    project.write(button, own + project.read(button));
    const { notes } = await add(project, ["ui/input"]);
    expect(notes).toContainEqual({
      code: "UNUSED",
      path: button,
      message: `Our code that used your getSpacing in ${button} is in another file now, and uses the one in ${folder}/control.ts. To use yours again, change it there.`,
    });
  });

  test("keeps a constant above the code that uses it", async () => {
    await using _context = await startSignedInServer();
    using project = createProject("vite");
    await add(project, ["ui/button"]);
    // The helper above the constant goes to another file.
    const own = 'const brand = "my-brand";\n\n';
    const start = "/** The styles of a button. */";
    edit(project, button, start, own + start);
    edit(project, button, '"font-medium"', "brand");
    await add(project, ["ui/input"], { edited: "split" });
    const text = project.read(button);
    expect(text).not.toContain("function getSpacing(");
    expect(text.indexOf(own)).toBeGreaterThan(0);
    expect(text.indexOf(own)).toBeLessThan(text.indexOf(" button = cv("));
  });

  test("keeps a stylesheet with an import of the person", async () => {
    await using _context = await startSignedInServer();
    using project = createProject("vite");
    await add(project, ["ui/select"]);
    const select = `${folder}/select.css`;
    const own = '@import "./mine.css";\n';
    project.write(select, `${own}\n${project.read(select)}`);
    project.write(`${folder}/mine.css`, "");
    // All of our rules in this file are for the input too.
    await add(project, ["ui/input"]);
    expect(project.read(select)).toBe(own);
    expect(project.read("src/index.css")).toContain("ui/select.css");
    expect(project.read(`${folder}/control.css`)).toContain("ui-control {");
  });

  test("leaves out what the person deleted, until something needs it", async () => {
    await using _context = await startSignedInServer();
    using project = createProject("vite");
    await add(project, ["ui/button"]);
    const css = `${folder}/button.css`;
    edit(project, css, "@utility ui-button {\n  cursor: default;\n}\n", "");
    edit(project, css, "@utility ui-control {\n  min-height: 2.5rem;\n}\n", "");
    await add(project, ["ui/input"]);
    expect(project.read(css)).not.toContain("ui-button");
    expect(project.read(css)).toContain("@custom-variant ui-pressed");
    // The input needs this one too.
    expect(project.read(`${folder}/control.css`)).toContain("ui-control {");
  });

  test("keeps a stylesheet that the person emptied", async () => {
    await using _context = await startSignedInServer();
    using project = createProject("vite");
    await add(project, ["ui/button"]);
    const css = `${folder}/button.css`;
    project.write(css, "");
    await add(project, ["ui/input"]);
    expect(project.read(css)).toBe("");
    const imports = project
      .read("src/index.css")
      .match(/(?<=@import "\.\/components\/ui\/)[^"]+/g);
    const files = getFiles(project).filter((path) => path.endsWith(".css"));
    expect(imports?.toSorted()).toEqual(files);
  });

  test("a formatter of the project is no edit", async () => {
    await using _context = await startSignedInServer();
    using project = createProject("vite");
    const packageJson = JSON.parse(project.read("package.json"));
    packageJson.devDependencies.prettier = "*";
    project.write("package.json", JSON.stringify(packageJson));
    linkFormatter(project.path, "prettier");
    project.write(".prettierrc", '{ "semi": false, "singleQuote": true }');
    await add(project, ["ui/button"]);
    const { kept, notes } = await add(project, ["ui/input"]);
    expect(kept).toEqual([]);
    const message = "Formatted with Prettier.";
    expect(notes).toEqual([{ code: "FORMAT", message }]);
    expect(project.read(button)).toContain("extend: [control]");
    expect(project.read(button)).toContain("from './control.ts'\n");
  });
});

test("the docs show a component as add writes it", async () => {
  await using _context = await startSignedInServer();
  using project = createProject("vite");
  const read = async (path?: string) => {
    const answer = await getDocs({
      client: "cli",
      name: "ui/input",
      project: path,
      hasSource: true,
    });
    if (!answer.ok) throw new Error(answer.message);
    return answer.value;
  };
  const alone = placeSource(await read());
  expect(alone?.[`${folder}/input.tsx`]).toContain('"ui-control"');
  await add(project, ["ui/button"]);
  const { source, manifest } = await read(project.path);
  await add(project, ["ui/input"]);
  expect(source?.["components/input.tsx"]).toBe(
    project
      .read(`${folder}/input.tsx`)
      .replaceAll(/from "(\.\/[^"]+)"/g, 'from "$1"'),
  );
  expect(manifest.files["components/input.tsx"]?.imports).toMatchObject({
    "./control.ts": "components/control.ts",
  });
  // `add` writes new imports as the person has them in our files.
  const input = `${folder}/input.tsx`;
  const alias = '"@/components/ui/control.ts"';
  edit(project, input, '"./control.ts"', alias);
  const config = readProject(project.path);
  if (!config.ok) throw new Error(config.message);
  const docs = await read(project.path);
  expect(placeSource(docs, config.value)?.[input]).toContain(alias);
  expect(getSource(docs, config.value)).toContain(alias);
});

describe("an update", () => {
  async function createOldProject(names: Name[]) {
    const context = await startSignedInServer({ plus: true });
    context.server.latest = "2026-12-01";
    const project = createProject("vite");
    await add(project, names);
    context.server.latest = "2026-12-15";
    return { context, project };
  }

  test("brings the new code to a project without edits", async () => {
    const { context, project } = await createOldProject([
      "ui/button",
      "ui/input",
    ]);
    await using _context = context;
    using _project = project;
    const { kept, conflicts, from, to } = await update(project);
    expect({ kept, conflicts, from, to }).toEqual({
      kept: [],
      conflicts: [],
      from: "2026-12-01",
      to: "2026-12-15",
    });
    using other = createProject("vite");
    await add(other, ["ui/button", "ui/input"]);
    expect(readAll(project)).toEqual(readAll(other));
    expect((await update(project)).write).toEqual([]);
  });

  test("keeps an edit that is in another place", async () => {
    const { context, project } = await createOldProject(["ui/button"]);
    await using _context = context;
    using _project = project;
    edit(project, button, '"font-medium"', '"font-bold"');
    const { kept } = await update(project);
    const text = project.read(button);
    expect(text).toContain('"font-bold"');
    expect(text).toContain('"touch-manipulation select-none"');
    expect(kept).toEqual([button]);
  });

  test("keeps an edit and the own rules in a stylesheet", async () => {
    const { context, project } = await createOldProject(["ui/button"]);
    await using _context = context;
    using _project = project;
    const css = `${folder}/button.css`;
    const pressed = '&[aria-pressed="true"], &[data-on]';
    edit(project, css, '&[aria-pressed="true"]', pressed);
    const own = ".mine {\n  color: red;\n}\n";
    project.write(css, `${project.read(css)}\n${own}`);
    const { conflicts, kept } = await update(project);
    expect(conflicts).toEqual([]);
    expect(kept).toEqual([css]);
    const text = project.read(css);
    expect(text).toContain(pressed);
    expect(text).toContain("cursor: default;");
    expect(text).toContain(own);
  });

  test("keeps an import that leads to a module of the person", async () => {
    const { context, project } = await createOldProject(["ui/button"]);
    await using _context = context;
    using _project = project;
    edit(
      project,
      button,
      'from "clava";\nimport type { C',
      'from "@/lib/clava";\nimport type { C',
    );
    await update(project);
    const text = project.read(button);
    expect(text).toContain('import { cv, splitProps } from "@/lib/clava";');
    expect(text).toContain("danger:");
  });

  test("keeps the code that the person has in place of our import", async () => {
    const { context, project } = await createOldProject([
      "ui/button",
      "ui/input",
    ]);
    await using _context = context;
    using _project = project;
    const [line = ""] =
      /import \{ control \} from .*\n/.exec(project.read(button)) ?? [];
    expect(line).toContain("control");
    edit(project, button, line, "");
    const start = "/** The styles of a button. */";
    const own = 'const control = cv({ class: "my-control" });\n\n';
    edit(project, button, start, own + start);
    await update(project);
    const text = project.read(button);
    expect(text).toContain("danger:");
    expect(text).toContain(own);
    expect(text).not.toContain("import { control }");
  });

  test("finds our code around the code of the person", async () => {
    const { context, project } = await createOldProject(["ui/button"]);
    await using _context = context;
    using _project = project;
    const own = `export function UserLink({ id, name }: User) {
  return <a href={\`/users/\${id}\`}>{name}</a>;
}

`;
    edit(project, button, "/**\n * A button.", `${own}/**\n * A button.`);
    edit(project, button, "export function B", "export default function B");
    const { conflicts } = await update(project);
    expect(conflicts).toEqual([]);
    const text = project.read(button);
    expect(text).toContain(own);
    expect(text).toContain(" * A button that people can press.\n");
    expect(text).toContain("\nexport default function Button(");
  });

  test("follows a component to its new file", async () => {
    const card = `${folder}/card.tsx`;
    const title = `${folder}/card-title.tsx`;
    const page = "src/page.tsx";
    const text = 'import { Card, CardTitle } from "./components/ui/card";\n';
    for (const client of ["cli", "mcp"] as const) {
      const { context, project } = await createOldProject(["ui/card"]);
      await using _context = context;
      using _project = project;
      project.write(page, text);
      edit(project, card, "return <h2 ", 'return <h2 id="mine" ');
      const { notes, conflicts, kept } = await update(project, {
        client,
        rest: client === "cli" ? "mine" : undefined,
      });
      expect(conflicts).toHaveLength(1);
      expect(kept).toContain(title);
      expect(project.read(card)).not.toContain("CardTitle");
      expect(project.read(title)).toContain('<h2 id="mine" ');
      expect(getComponents(project)).toEqual(["card", "card-title"]);
      expect(notes).toContainEqual({
        code: "MOVED",
        path: card,
        message: `CardTitleProps and CardTitle from ${card} are in ${title} now.`,
      });
      // An agent changes the code of the app itself.
      expect(project.read(page)).toBe(
        client === "mcp"
          ? text
          : 'import { Card } from "./components/ui/card";\nimport { CardTitle } from "./components/ui/card-title";\n',
      );
    }
  });

  test("follows a component whose whole file has another name", async () => {
    const note = `${folder}/note.tsx`;
    const message = `${folder}/message.tsx`;
    const text = `export * from "./components/ui/note";
export * as Tips from "./components/ui/note";
export const loadTips = () => import("./components/ui/note");
`;
    const ownComment = "/** Our text. */";
    for (const isEdited of [false, true]) {
      const { context, project } = await createOldProject(["ui/note"]);
      await using _context = context;
      using _project = project;
      project.write("src/ui.ts", text);
      if (isEdited) {
        edit(project, note, "/** A text next to the content. */", ownComment);
      }
      const { notes, conflicts } = await update(project);
      expect(conflicts).toEqual([]);
      expect(getFiles(project)).toEqual(["message.tsx", "ui.css"]);
      // Another component has a private helper with the name of an old one.
      expect(getComponents(project)).toEqual(["message"]);
      expect(project.read(message)).toContain('isUrgent ? "alert" : "note";');
      expect(project.read(message).includes(ownComment)).toBe(isEdited);
      expect(project.read("src/ui.ts")).toBe(
        text.replaceAll("ui/note", "ui/message"),
      );
      expect(notes).toContainEqual({
        code: "MOVED",
        path: note,
        message: `NoteProps and Note from ${note} are in ${message} now.`,
      });
    }
  });

  test("keeps all that an edited part needs", async () => {
    const { context, project } = await createOldProject(["ui/input"]);
    await using _context = context;
    using _project = project;
    const input = `${folder}/input.tsx`;
    edit(project, input, "return <p ", 'return <p id="mine" ');
    const { conflicts } = await update(project, { rest: "mine" });
    expect(conflicts).toHaveLength(1);
    const text = project.read(input);
    expect(text).toContain('<p id="mine" ');
    expect(text).toContain("export interface InputHintProps");
    expect(text).toContain("const inputHint = cv(");
    expect(project.read(`${folder}/input.css`)).toContain(
      "@utility ui-input-hint",
    );
  });

  test("keeps our old code that the code of the person uses", async () => {
    const { context, project } = await createOldProject(["ui/input"]);
    await using _context = context;
    using _project = project;
    const input = `${folder}/input.tsx`;
    const own = "\nexport const Hint = () => <InputHint>Help</InputHint>;\n";
    project.write(input, `${project.read(input)}${own}`);
    await update(project);
    const text = project.read(input);
    expect(text).toContain(own);
    expect(text).toContain("function InputHint(");
    expect(text).toContain("const inputHint = cv(");
  });

  test("keeps our old code that an edit of our code uses", async () => {
    const { context, project } = await createOldProject(["ui/input"]);
    await using _context = context;
    using _project = project;
    const input = `${folder}/input.tsx`;
    const own = "if (!label) return <InputHint>Help</InputHint>;";
    edit(project, input, "const id = ", `${own}\n  const id = `);
    const { conflicts } = await update(project);
    expect(conflicts).toEqual([]);
    const text = project.read(input);
    expect(text).toContain(own);
    expect(text).toContain("function InputHint(");
    expect(text).toContain("const inputHint = cv(");
  });

  test("keeps our shared helper that an edit of our code uses", async () => {
    const { context, project } = await createOldProject([
      "ui/note",
      "ui/badge",
    ]);
    await using _context = context;
    using _project = project;
    // Both components use the helper, so it has another file.
    const helpers = project.read(`${folder}/ui.ts`);
    expect(helpers).toContain("export function getTitle(");
    const own = '<p id="mine" role={role} title={getTitle("note")} ';
    edit(
      project,
      `${folder}/note.tsx`,
      '<p role={role} title={getTitle("note")} ',
      own,
    );
    await update(project, { rest: "mine" });
    const text = project.read(`${folder}/message.tsx`);
    expect(text).toContain(own);
    expect(text).toMatch(/import \{ getTitle \} from "\.\/ui(?:\.ts)?";/);
    expect(project.read(`${folder}/ui.ts`)).toBe(helpers);
  });

  test("an edit never goes to other code with the same name", async () => {
    const { context, project } = await createOldProject(["ui/note"]);
    await using _context = context;
    using _project = project;
    const note = `${folder}/note.tsx`;
    edit(project, note, '"alert" : "note"', '"alert" : "region"');
    // A component that comes with the update has another private helper with
    // this name.
    edit(project, "ariakit.json", '"note"', '"note",\n    "select"');
    const { notes } = await update(project, { rest: "mine" });
    expect(project.read(`${folder}/select.tsx`)).not.toContain("region");
    expect(project.read(note)).toContain('"alert" : "region"');
    expect(notes).toContainEqual({
      code: "GONE",
      path: note,
      message: `The new version does not have getTone from ${note}. Yours is still there, because you changed it.`,
    });
  });

  test("stops when a file would have a name twice", async () => {
    const tip = `${folder}/tip.tsx`;
    const cases = [
      {
        // The new version has other code with the name of this helper.
        name: "getTipTone",
        path: tip,
        change: (text: string) => text.replace('"calm"', '"loud"'),
      },
      {
        name: "getToneName",
        path: tip,
        change: (text: string) => `${text}\nconst getToneName = 1;\n`,
      },
      {
        // Both names are ours, and the first one has all of the code.
        name: "button",
        path: button,
        change: (text: string) =>
          text
            .replace(
              /function getSpacing\([^]*?\n}\n/,
              "const getSpacing = String,",
            )
            .replace(/\/\*\* The styles of a button. \*\/\nexport const /, ""),
      },
    ];
    for (const { name, path, change } of cases) {
      const { context, project } = await createOldProject([
        "ui/tip",
        "ui/button",
      ]);
      await using _context = context;
      using _project = project;
      project.write(path, change(project.read(path)));
      const before = readAll(project);
      for (const client of ["cli", "mcp"] as const) {
        const result = await planUpdate({
          client,
          project: project.path,
          rest: client === "cli" ? "mine" : undefined,
        });
        expect(result).toMatchObject({
          code: "CONFIG",
          message: `${path} would have ${name} twice, because our new code needs the same name there. Rename what is there now, and its uses, first.`,
        });
      }
      expect(readAll(project)).toEqual(before);
    }
  });

  test("keeps a helper of ours that the person exported", async () => {
    const { context, project } = await createOldProject(["ui/note"]);
    await using _context = context;
    using _project = project;
    const note = `${folder}/note.tsx`;
    edit(project, note, "function getTone(", "export function getTone(");
    const { conflicts, notes } = await update(project);
    expect(conflicts).toEqual([]);
    expect(project.read(note)).toContain("export function getTone(");
    expect(notes).toContainEqual({
      code: "GONE",
      path: note,
      message: `The new version does not have getTone from ${note}. Yours is still there, because you changed it.`,
    });
  });

  test("brings a component that another branch has already", async () => {
    const { context, project } = await createOldProject(["ui/button"]);
    await using _context = context;
    using _project = project;
    // The other branch has the newest version.
    edit(project, "ariakit.json", '"button"', '"button",\n    "select"');
    await update(project);
    expect(getComponents(project)).toEqual(["button", "select"]);
    expect(getFiles(project)).toContain("select.tsx");
    edit(project, "ariakit.json", '"select"', '"selct"');
    expect(
      await planUpdate({ client: "cli", project: project.path }),
    ).toMatchObject({
      code: "CONFIG",
      message:
        'ariakit.json has ui/selct in "components", but the version 2026-12-15 has no such component.',
    });
  });

  test("stops for a newer component that needs Ariakit Plus", async () => {
    const { context, project } = await createOldProject(["ui/button"]);
    await using _context = context;
    using _project = project;
    context.server.plus = false;
    context.server.lockedNames = ["select"];
    // A person with Plus has the newest version in another branch.
    edit(project, "ariakit.json", '"button"', '"button",\n    "select"');
    const before = readAll(project);
    expect(
      await planUpdate({ client: "cli", project: project.path }),
    ).toMatchObject({
      code: "PLUS",
      message: expect.stringMatching(
        /^This project has ui\/select, which needs Ariakit Plus\. /,
      ),
    });
    expect(readAll(project)).toEqual(before);
  });

  test("deletes a component that is gone, but not with an edit", async () => {
    const badge = `${folder}/badge.tsx`;
    const createBadgeProject = async () => {
      const result = await createOldProject(["ui/button", "ui/badge"]);
      expect(getFiles(result.project)).toContain("frame.tsx");
      return result;
    };
    {
      const { context, project } = await createBadgeProject();
      await using _context = context;
      using _project = project;
      const { notes, conflicts } = await update(project);
      expect(conflicts).toEqual([]);
      expect(notes).toContainEqual({
        code: "GONE",
        message: "The new version has no ui/badge.",
      });
      expect(getFiles(project)).not.toContain("badge.tsx");
    }
    for (const side of ["mine", "new"] as const) {
      const { context, project } = await createBadgeProject();
      await using _context = context;
      using _project = project;
      edit(project, badge, "/** A short label. */", "/** Our label. */");
      expect(
        await planUpdate({ client: "cli", project: project.path }),
      ).toMatchObject({
        code: "CONFLICT",
        data: {
          conflicts: [
            {
              path: badge,
              kind: "removed",
              parts: [{ mine: "/** Our label. */" }],
            },
          ],
        },
      });
      const { conflicts } = await update(project, { rest: side });
      expect(conflicts).toMatchObject([{ path: badge, side }]);
      expect(getComponents(project)).not.toContain("badge");
      if (side === "new") {
        expect(getFiles(project)).not.toContain("badge.tsx");
        continue;
      }
      const text = project.read(badge);
      expect(text).toContain("/** Our label. */");
      expect(text).toContain("export interface BadgeProps");
      expect(text).toContain("const badge = cv(");
    }
  });

  test("keeps a component that is gone and that the app imports", async () => {
    const badge = `${folder}/badge.tsx`;
    const page = "src/page.tsx";
    const text = 'import { Badge } from "./components/ui/badge";\n';
    for (const client of ["cli", "mcp"] as const) {
      const { context, project } = await createOldProject([
        "ui/badge",
        "ui/frame",
        "ui/tip",
      ]);
      await using _context = context;
      using _project = project;
      project.write(page, text);
      const { notes, conflicts } = await update(project, { client });
      expect(conflicts).toEqual([]);
      expect(getComponents(project)).not.toContain("badge");
      // An agent changes the code of the app itself.
      const isKept = client === "cli";
      expect(getFiles(project).includes("badge.tsx")).toBe(isKept);
      const stay = ` Its code stays as it is, because ${page} seems to import it.`;
      expect(notes).toContainEqual({
        code: "GONE",
        message: `The new version has no ui/badge.${isKept ? stay : ""}`,
      });
      if (!isKept) continue;
      expect(project.read(badge)).toContain("export function Badge");
      expect(project.read(badge)).not.toContain('from "./');
      // A style recipe that merged into its own extends another name of this
      // one.
      expect(project.read(badge)).toContain("const frame = cv(");
      expect((await update(project)).write).toEqual([]);
    }
    {
      // Nothing else has its styles here.
      const { context, project } = await createOldProject(["ui/badge"]);
      await using _context = context;
      using _project = project;
      project.write(page, text);
      await update(project);
      expect(getFiles(project)).toEqual(["badge.css", "badge.tsx", "ui.css"]);
      expect(project.read("src/index.css")).toContain("ui/badge.css");
    }
    // The person can still delete their edited file.
    const { context, project } = await createOldProject(["ui/badge"]);
    await using _context = context;
    using _project = project;
    project.write(page, text);
    edit(project, badge, "/** A short label. */", "/** Our label. */");
    const { notes } = await update(project, { rest: "new" });
    expect(getFiles(project)).toEqual(["ui.css"]);
    expect(notes).toContainEqual({
      code: "GONE",
      message: `The new version has no ui/badge. ${page} seems to import it, so change that code.`,
    });
  });

  test("follows the style recipes that our examples import", async () => {
    const example = "src/components/input-labeled-example.tsx";
    for (const client of ["cli", "mcp"] as const) {
      const { context, project } = await createOldProject([
        "ui/button",
        "ui/card",
        "ui/frame",
        "input/labeled",
      ]);
      await using _context = context;
      using _project = project;
      // Our style recipe is only for other components then.
      context.server.changeVersion = (version) =>
        renameComponent(version, "frame", "panel");
      expect(project.read(example)).toContain('from "./ui/frame.tsx"');
      const page = 'import { frame, Frame } from "./components/ui/frame";\n';
      project.write("src/page.ts", page);
      const { notes } = await update(project, { client });
      expect(getFiles(project)).toContain("frame.ts");
      expect(getFiles(project)).not.toContain("frame.tsx");
      const message = `frame from ${folder}/frame.tsx is in ${folder}/frame.ts now.`;
      const moved = notes.filter((note) => note.message.startsWith(message));
      if (client === "mcp") {
        // An agent changes the app itself.
        expect(moved).toEqual([
          { code: "MOVED", path: `${folder}/frame.tsx`, message },
        ]);
        continue;
      }
      expect(moved).toEqual(
        ["src/page.ts", example].map((path) => ({
          code: "MOVED",
          path,
          message: `${message} The import in ${path} is different.`,
        })),
      );
      expect(project.read(example)).toContain('from "./ui/frame.ts"');
      expect(project.read("src/page.ts"))
        .toBe(`import { frame } from "./components/ui/frame";
import { Frame } from "./components/ui/panel";
`);
    }
  });

  test("a shared file gets another ending with a component of its name", async () => {
    const control = `${folder}/control`;
    const names: Name[] = ["ui/button", "ui/input", "ui/separator"];
    const cases: [line?: string, isStopped?: boolean][] = [
      [],
      ['import * as Controls from "./control";'],
      ['import * as Controls from "./control.ts";', true],
    ];
    for (const [line, isStopped] of cases) {
      const { context, project } = await createOldProject(names);
      await using _context = context;
      using _project = project;
      context.server.changeVersion = (version) =>
        renameComponent(version, "message", "control");
      expect(getFiles(project)).toContain("control.ts");
      const separator = `${folder}/separator.tsx`;
      if (line) {
        project.write(separator, `${line}\n${project.read(separator)}`);
      }
      if (isStopped) {
        expect(
          await planUpdate({ client: "cli", project: project.path }),
        ).toMatchObject({
          code: "CONFIG",
          message: expect.stringContaining(
            `${separator} would import ${control}.ts, which would not be there any more.`,
          ),
        });
        continue;
      }
      const { remove } = await update(project);
      expect(remove.map(({ path }) => path)).toEqual([`${control}.ts`]);
      expect(project.read(button)).toContain('from "./control.tsx"');
    }
  });

  test.each([
    ["button", 'import * as Badges from "./badge";'],
    ["button", 'export const loadBadge = () => import("./badge");'],
    ["button", "export const loadBadge = () => import(`./badge`);"],
    ["button", 'import source from "./badge.tsx?raw";'],
    ["button", 'export const badge = require("./badge");'],
    // Our code in this file is the same in both versions.
    ["separator", 'import * as Badges from "./badge";'],
  ] as const)(
    "stops when an edited %s needs a component that is gone: %s",
    async (name, line) => {
      const path = `${folder}/${name}.tsx`;
      const code = `${line}\n`;
      const names: Name[] = [`ui/${name}`, "ui/badge"];
      const { context, project } = await createOldProject(names);
      await using _context = context;
      using _project = project;
      project.write(path, `${code}${project.read(path)}`);
      expect(
        await planUpdate({ client: "cli", project: project.path }),
      ).toMatchObject({
        code: "CONFIG",
        message: expect.stringContaining(
          `${path} would import ${folder}/badge.tsx, which would not be there any more.`,
        ),
      });
      // In a file of the person, the same code keeps the component.
      edit(project, path, code, "");
      project.write("src/label.ts", code.replace("./", "./components/ui/"));
      await update(project);
      expect(getFiles(project)).toContain("badge.tsx");
    },
  );

  test("a component with another name needs no change by hand", async () => {
    const { context, project } = await createOldProject([
      "ui/badge",
      "ui/note",
    ]);
    await using _context = context;
    using _project = project;
    project.write(
      "src/page.tsx",
      `import { Badge } from "./components/ui/badge";
import { Note } from "./components/ui/note";
`,
    );
    const { notes } = await update(project);
    expect(project.read("src/page.tsx")).toContain("ui/message");
    expect(notes).toContainEqual({
      code: "GONE",
      message: "The new version has no ui/note.",
    });
  });

  test("asks about each edited file of a component that is gone", async () => {
    const names: Name[] = ["ui/badge", "ui/tip"];
    const [code, css] = [`${folder}/badge.tsx`, `${folder}/badge.css`];
    const cases: [Partial<PlanUpdateOptions>, string[]?][] = [
      [{ rest: "mine" }, [code, css]],
      [{ rest: "new" }, []],
      [{ mine: [css], new: [code] }],
      [{ rest: "mine", new: [css] }],
    ];
    for (const [sides, files] of cases) {
      const { context, project } = await createOldProject(names);
      await using _context = context;
      using _project = project;
      edit(project, code, "/** A short label. */", "/** Our label. */");
      edit(project, css, ": ", ": 20px + ");
      const options = { client: "cli", project: project.path } as const;
      expect(await planUpdate(options)).toMatchObject({
        code: "CONFLICT",
        data: { conflicts: [{ path: code }, { path: css }] },
      });
      const result = await planUpdate({ ...options, ...sides });
      if (!files) {
        expect(result).toMatchObject({
          code: "CONFIG",
          message: expect.stringMatching(
            /badge\.(?:css|tsx).*badge\.(?:css|tsx)/,
          ),
        });
        continue;
      }
      if (!result.ok) throw new Error(result.message);
      apply(project, result.value);
      expect(getFiles(project).filter((path) => /badge/.test(path))).toEqual(
        files.map((path) => posix.basename(path)).sort(),
      );
      if (!files.length) continue;
      expect([code, css].map((path) => project.read(path))).toEqual([
        expect.stringContaining("/** Our label. */"),
        expect.stringContaining(": 20px + "),
      ]);
    }
  });

  test("deletes the own code of the person with the file that it is in", async () => {
    const { context, project } = await createOldProject([
      "ui/button",
      "ui/badge",
    ]);
    await using _context = context;
    using _project = project;
    const badge = `${folder}/badge.tsx`;
    project.write(badge, `${project.read(badge)}\nexport const mine = 1;\n`);
    const options = { client: "cli", project: project.path } as const;
    const result = await planUpdate({ ...options, rest: "mine" });
    if (!result.ok) throw new Error(result.message);
    expect(result.value.remove).toEqual([]);
    const { conflicts } = await update(project, { rest: "new" });
    // The question about the file showed it.
    expect(conflicts).toMatchObject([
      { path: badge, parts: [{ mine: expect.stringContaining("mine = 1") }] },
    ]);
    expect(getFiles(project)).not.toContain("badge.tsx");
  });

  test("asks for a side when both changed the same lines", async () => {
    const { context, project } = await createOldProject(["ui/button"]);
    await using _context = context;
    using _project = project;
    edit(project, button, '"touch-manipulation"', '"touch-none"');
    const before = readAll(project);
    const line =
      project.read(button).split("\n").indexOf('    "touch-none",') + 1;
    const parts = [
      {
        line,
        mine: '    "touch-none",',
        new: '    "touch-manipulation select-none",',
      },
    ];
    const path = project.path;
    expect(await planUpdate({ client: "cli", project: path })).toMatchObject({
      ok: false,
      code: "CONFLICT",
      data: { conflicts: [{ path: button, kind: "lines", parts }] },
    });
    expect(readAll(project)).toEqual(before);
    const { conflicts } = await update(project, { mine: ["button.tsx"] });
    expect(project.read(button)).toContain('"touch-none",');
    expect(project.read(button)).toContain("danger:");
    expect(conflicts).toMatchObject([{ side: "mine", parts }]);
    // The next update has no conflict there.
    expect((await update(project)).write).toEqual([]);
  });

  test("shows all of the code when only one tag of an element has a conflict", async () => {
    const input = `${folder}/input.tsx`;
    const cases = [
      { client: "cli", rest: "mine" },
      { client: "cli", rest: "new" },
      { client: "mcp", rest: undefined },
    ] as const;
    for (const { client, rest } of cases) {
      const { context, project } = await createOldProject(["ui/input"]);
      await using _context = context;
      using _project = project;
      // Only the opening tag is on a line with the edit.
      edit(
        project,
        input,
        "<label id={id}>",
        '<label id={id} className="mine">',
      );
      const { conflicts } = await update(project, { client, rest });
      expect(conflicts).toMatchObject([
        {
          path: input,
          side: rest ?? "mine",
          parts: [
            {
              mine: expect.stringMatching(/^ {4}<label [^]*<\/label>$/),
              new: expect.stringMatching(/^ {4}<div>[^]*<\/div>$/),
            },
          ],
        },
      ]);
      const text = project.read(input);
      const isNew = rest === "new";
      expect(text.includes("</div>")).toBe(isNew);
      expect(text.includes('className="mine"')).toBe(!isNew);
    }
  });

  test("takes the new side, or lets an agent merge", async () => {
    const { context, project } = await createOldProject(["ui/button"]);
    await using _context = context;
    using _project = project;
    edit(project, button, '"touch-manipulation"', '"touch-none"');
    const before = readAll(project);
    const plan = await update(project, { rest: "new" });
    expect(plan.conflicts).toMatchObject([{ side: "new" }]);
    expect(plan.kept).toEqual([]);
    expect(project.read(button)).not.toContain("touch-none");
    for (const [path, text] of Object.entries(before)) {
      project.write(path, text);
    }
    const agentPlan = await update(project, { client: "mcp" });
    expect(agentPlan.conflicts).toMatchObject([{ side: "mine" }]);
    expect(agentPlan.kept).toEqual([button]);
    expect(project.read(button)).toContain('"touch-none",');
  });

  test("keeps edited code whole that is whole in ariakit.json", async () => {
    const { context, project } = await createOldProject(["ui/button"]);
    await using _context = context;
    using _project = project;
    edit(project, button, '"font-medium"', '"font-bold"');
    await add(project, ["ui/input"], { edited: "keep" });
    await update(project);
    const text = project.read(button);
    expect(text).toContain('"font-bold"');
    expect(text).toContain('"touch-manipulation select-none"');
    expect(text).not.toContain("extend: [control]");
  });

  test("stops for a component that another person got with Plus", async () => {
    await using context = await startSignedInServer({ plus: true });
    using project = createProject("vite");
    context.server.lockedNames = ["input"];
    await add(project, ["ui/button", "ui/input"]);
    context.server.plus = false;
    const before = readAll(project);
    expect(
      await planUpdate({ client: "cli", project: project.path }),
    ).toMatchObject({
      code: "PLUS",
      message: expect.stringMatching(
        /^This project has ui\/input, which needs Ariakit Plus\. /,
      ),
    });
    expect(await runAdd(project, ["ui/card"])).toMatchObject({ code: "PLUS" });
    expect(readAll(project)).toEqual(before);
  });

  test("a part of a component that needs Ariakit Plus now stays there", async () => {
    const { context, project } = await createOldProject(["ui/card"]);
    await using _context = context;
    using _project = project;
    context.server.plus = false;
    context.server.lockedNames = ["card"];
    edit(project, `${folder}/card.tsx`, "return <h2 ", 'return <h2 id="mine" ');
    const card = project.read(`${folder}/card.tsx`);
    // The new version has a free component with the names of this part.
    const { notes } = await update(project);
    expect(notes).toMatchObject([{ code: "PLUS" }]);
    expect(getComponents(project)).toEqual([]);
    // Its styles still need the ones of `ui.css`.
    expect(getFiles(project)).toEqual(["card.css", "card.tsx", "ui.css"]);
    expect(project.read(`${folder}/card.tsx`)).toBe(card);
    await add(project, ["ui/button"]);
    expect(getFiles(project)).toContain("button.tsx");
    expect(project.read(`${folder}/card.tsx`)).toBe(card);
  });

  test("a project without a component can get one again", async () => {
    const { context, project } = await createOldProject(["ui/badge"]);
    await using _context = context;
    using _project = project;
    await update(project);
    expect(getFiles(project)).toEqual(["ui.css"]);
    expect((await update(project)).write).toEqual([]);
    await add(project, ["ui/button"]);
    expect(getFiles(project)).toEqual(["button.css", "button.tsx", "ui.css"]);
  });

  test("leaves a component alone that needs Ariakit Plus now", async () => {
    const { context, project } = await createOldProject([
      "ui/button",
      "ui/input",
    ]);
    await using _context = context;
    using _project = project;
    const { server } = context;
    server.plus = false;
    server.lockedNames = ["input"];
    const { notes } = await update(project);
    expect(notes).toEqual([
      {
        code: "PLUS",
        message:
          "ui/input needs Ariakit Plus now. Its code stays as it is, and update does not change it any more.",
      },
    ]);
    expect(getComponents(project)).toEqual(["button"]);
    // The button does not share the code any more, so the input has its own.
    expect(project.read(button)).not.toContain("extend: ");
    expect(project.read(button)).toContain("danger:");
    expect(getFiles(project)).toEqual([
      "button.css",
      "button.tsx",
      "input.css",
      "input.tsx",
      "ui.css",
    ]);
    const input = project.read(`${folder}/input.tsx`);
    expect(input).not.toContain('from "./');
    expect(input).toContain('\n    "touch-manipulation",\n');
    expect(input).toContain("\n  extend: [control],\n");
    expect(project.read("src/index.css")).toContain("ui/input.css");
    // Nothing happens to it later.
    expect((await update(project)).write).toEqual([]);
    await add(project, ["ui/select"]);
    expect(project.read(`${folder}/input.tsx`)).toBe(input);
  });
});
