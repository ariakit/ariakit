import {
  existsSync,
  mkdirSync,
  readFileSync,
  rmSync,
  symlinkSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { expect, test, vi } from "vitest";
import { acquireLock } from "../lock.ts";
import { planAdd } from "../plan-add.ts";
import { runAndStop, runProgram } from "../test-utils/program.ts";
import {
  createFolder,
  createProject,
  installPackage,
  readAll,
} from "../test-utils/project.ts";
import type { TestFolder } from "../test-utils/project.ts";
import { startSignedInServer } from "../test-utils/sign-in.ts";
import { startInTerminal } from "../test-utils/terminal.ts";
import { addFakePrettier } from "../test-utils/update-project.ts";

function add(folder: TestFolder, ...args: string[]) {
  return runProgram(["add", ...args, "--no-install"], { cwd: folder.path });
}

const ui = "src/components/ui";

const buttonFiles = [
  `${ui}/button.css`,
  `${ui}/button.styles.ts`,
  `${ui}/button.tsx`,
  `${ui}/index.css`,
  `${ui}/ui.css`,
];

/** The paths of the files that are new or that have another text. */
function getChanges(
  before: Record<string, string>,
  after: Record<string, string>,
) {
  for (const path of Object.keys(before)) {
    expect(after).toHaveProperty([path]);
  }
  return Object.keys(after).filter((path) => after[path] !== before[path]);
}

test("adds an example with its components", async () => {
  await using context = await startSignedInServer();
  using project = createProject("vite");
  const before = readAll(project);
  const { exitCode, stdout, stderr } = await add(project, "dialog");
  expect({ exitCode, stderr }).toEqual({ exitCode: 0, stderr: "" });
  expect(stdout)
    .toBe(`Added dialog to src/components/ui (10 files, version 2026-12-15)
Example   src/components/dialog-example.tsx (import it in a page to see it)
Styles    imported in src/index.css
Website   ${context.server.url}/react/recipes/dialog/

Now install the packages:
npm install "@ariakit/react@^0.4.45" "@ariakit/tailwind@^0.3.0" "clava@^0.7.5"

To change the brand color, add this to src/index.css after our import:
  :root { --color-brand: #c2410c; }
`);
  const after = readAll(project);
  expect(getChanges(before, after)).toEqual(
    [
      "ariakit.json",
      "src/components/dialog-example.tsx",
      ...buttonFiles,
      `${ui}/dialog.css`,
      `${ui}/dialog.styles.ts`,
      `${ui}/dialog.tsx`,
      `${ui}/utils/use-description.ts`,
      "src/index.css",
    ].sort(),
  );
  expect(after["src/index.css"]).toBe(
    before["src/index.css"]?.replace(
      '@import "tailwindcss";\n',
      '@import "tailwindcss";\n@import "./components/ui/index.css";\n',
    ),
  );
  expect(after["src/components/dialog-example.tsx"]).toContain(
    'import { Button } from "./ui/button.tsx";',
  );
  expect(JSON.parse(after["ariakit.json"] ?? "")).toEqual({
    format: 1,
    version: "2026-12-15",
    css: "src/index.css",
    earlier: [],
    folders: {
      examples: "src/components",
      components: ui,
      styles: ui,
      utils: `${ui}/utils`,
    },
    endings: "keep",
    useClient: false,
    files: [
      "components/button.styles.ts",
      "components/button.tsx",
      "components/dialog.styles.ts",
      "components/dialog.tsx",
      "styles/button.css",
      "styles/dialog.css",
      "styles/ui.css",
      "utils/use-description.ts",
    ],
  });

  // The same again changes no byte.
  const again = await add(project, "dialog", "ui/dialog");
  expect(again.exitCode).toBe(0);
  expect(again.stdout).toMatch(/^dialog, ui\/dialog: all files are there/);
  expect(readAll(project)).toEqual(after);
});

test("adds a component without an example, and then more", async () => {
  await using _context = await startSignedInServer();
  using project = createProject("next-src");
  const before = readAll(project);
  const { exitCode } = await add(project, "ui/button");
  expect(exitCode).toBe(0);
  const first = readAll(project);
  expect(getChanges(before, first)).toEqual(
    ["ariakit.json", ...buttonFiles, "src/app/globals.css"].sort(),
  );
  expect(first[`${ui}/button.tsx`]).toMatch(/^"use client";\n/);
  expect(first["src/app/globals.css"]).toContain(
    '@import "tailwindcss";\n@import "../components/ui/index.css";\n',
  );

  // Edits of the person stay.
  project.write(`${ui}/button.tsx`, "// Mine.\n");
  project.write(`${ui}/index.css`, `${first[`${ui}/index.css`]}/* Mine. */\n`);
  const { stdout } = await add(project, "ui/dialog");
  expect(stdout).toContain(
    `Kept      ${ui}/button.tsx (different from ours)\n`,
  );
  // Only the first time.
  expect(stdout).not.toContain("brand color");
  const second = readAll(project);
  expect(second[`${ui}/button.tsx`]).toBe("// Mine.\n");
  expect(second[`${ui}/index.css`]).toMatch(
    /button\.css";\n@import "\.\/dialog\.css";[^]*\/\* Mine\. \*\/\n$/,
  );
  expect(second["src/app/globals.css"]).toBe(first["src/app/globals.css"]);
});

test("an example file that is there stays", async () => {
  await using _context = await startSignedInServer();
  using project = createProject("vite");
  const path = "src/components/dialog-example.tsx";
  project.write(path, "// Mine.\n");
  const { exitCode, stdout } = await add(project, "dialog");
  expect(exitCode).toBe(0);
  expect(stdout).toContain(`\nKept      ${path} (different from ours)\n`);
  expect(stdout).not.toMatch(/^Example /m);
  expect(project.read(path)).toBe("// Mine.\n");
});

test("takes a link to a page, and capital letters", async () => {
  await using _context = await startSignedInServer();
  using project = createProject("vite");
  const page = "https://next.ariakit.com/react/recipes/dialog/";
  const names = [`${page}#side-sheet`, page, "UI/Button", "ui/button"];
  const { stdout } = await add(project, ...names, "--dry-run", "--json");
  const { items } = JSON.parse(stdout).value;
  expect(items).toHaveLength(3);
  const text = await add(project, "ui/button", "dialog/side-sheet");
  expect(text.stdout).toContain("\nExample   src/components/dialog-side");
  expect(text.stdout).not.toMatch(/^Docs /m);
  const components = await runProgram(
    ["add", "ui/button", "ui/dialog", "--no-install", "--cwd", project.path],
    { cwd: tmpdir() },
  );
  expect(components.stdout).toContain(
    `\nDocs      npx ariakit@latest docs --cwd '${project.path}' <name>\n`,
  );
  expect(items).toMatchObject([
    { name: "dialog/side-sheet" },
    { name: "dialog" },
    { name: "ui/button" },
  ]);
});

test("--dry-run says what would change, and writes nothing", async () => {
  await using _context = await startSignedInServer();
  using project = createProject("vite");
  const before = readAll(project);
  const { exitCode, stdout } = await add(project, "ui/button", "--dry-run");
  expect(exitCode).toBe(0);
  expect(stdout).toMatch(/^This would add ui\/button to src\/components\/ui/);
  expect(stdout).toContain(`\n  + ${ui}/button.tsx\n`);
  expect(stdout).toContain("\n  ~ src/index.css\n  + ariakit.json\n");
  expect(stdout).toContain("\nTo install the packages, run:\nnpm install ");
  const args = ["add", "ui/button", "--dry-run"];
  const install = await runProgram(args, { cwd: project.path });
  expect(install.stdout).toContain("\nThis would install the packages:\nnpm ");
  expect(readAll(project)).toEqual(before);
});

test("--folder and --css are for the first time", async () => {
  await using _context = await startSignedInServer();
  using project = createProject("vite");
  project.write("src/admin.css", '@import "tailwindcss";');
  const stop = await add(project, "ui/button");
  expect(stop).toEqual({
    exitCode: 2,
    stdout: "",
    stderr: `error: More than one stylesheet imports Tailwind CSS: src/admin.css, src/index.css.
Run the command again with the stylesheet that your app loads:
  --css src/admin.css
  --css src/index.css
`,
  });
  const args = ["--css", "src/admin.css", "--folder", "components=src/ui"];
  const { exitCode } = await add(
    project,
    "ui/button",
    ...args,
    "--folder",
    "styles=src/styles",
  );
  expect(exitCode).toBe(0);
  const after = readAll(project);
  expect(after).toHaveProperty(["src/ui/button.tsx"]);
  expect(after).toHaveProperty(["src/styles/button.css"]);
  expect(after["src/admin.css"]).toBe(
    '@import "tailwindcss";\n@import "./styles/index.css";',
  );
  // The same values are fine.
  expect(await add(project, "ui/button", ...args)).toMatchObject({
    exitCode: 0,
  });
  expect(
    await add(project, "ui/button", "--css", "src/index.css"),
  ).toMatchObject({
    exitCode: 1,
    stderr: expect.stringContaining(
      "error: ariakit.json already has src/admin.css as the stylesheet.\n",
    ),
  });
  expect(readAll(project)).toEqual(after);

  // Each `add` writes into the stylesheet, so it cannot be another file.
  using other = createProject("vite");
  const before = readAll(other);
  expect(await add(other, "ui/button", "--css", "package.json")).toMatchObject({
    exitCode: 2,
    stderr: `error: package.json is not a CSS file.
Run the command again with the stylesheet that your app loads:
  --css src/index.css
`,
  });
  expect(readAll(other)).toEqual(before);
  const config = after["ariakit.json"]?.replace(
    "src/admin.css",
    "package.json",
  );
  project.write("ariakit.json", config ?? "");
  expect(await add(project, "ui/tabs")).toMatchObject({
    exitCode: 1,
    stderr: expect.stringContaining('"css" is wrong. Expected a CSS file'),
  });
  expect(readAll(project)).toEqual({ ...after, "ariakit.json": config });
  project.write("ariakit.json", after["ariakit.json"] ?? "");

  rmSync(join(project.path, "src/styles/button.css"));
  const { stdout } = await add(project, "ui/button");
  expect(stdout).toMatch(/^Added ui\/button to src\/styles \(1 file, /);
  expect(readAll(project)).toEqual(after);
});

test("--import sets the imports of our files, and docs has them too", async () => {
  await using _context = await startSignedInServer();
  using project = createProject("next");
  const folder = ["--folder", "components=components/ui"];
  const args = [...folder, "--import", "components=@/components/ui"];
  expect(await add(project, "dialog", ...args)).toMatchObject({ exitCode: 0 });
  expect(JSON.parse(project.read("ariakit.json"))).toMatchObject({
    imports: {
      components: "@/components/ui",
      utils: "@/components/ui/utils",
    },
  });
  const line = 'import { Button } from "@/components/ui/button";';
  expect(project.read("components/ui/dialog.tsx")).toContain(
    'from "@/components/ui/utils/use-description";',
  );
  expect(project.read("components/dialog-example.tsx")).toContain(line);
  expect(project.read("app/globals.css")).toContain(
    '@import "../components/ui/index.css";',
  );
  // A later command needs no option.
  expect(await add(project, "dialog/side-sheet")).toMatchObject({
    exitCode: 0,
  });
  const path = "components/dialog-side-sheet-example.tsx";
  expect(project.read(path)).toContain(line);
  const { stdout } = await runProgram(["docs", "dialog"], {
    cwd: project.path,
  });
  expect(stdout).toContain(line);
});

test("--use-client is for a package that a Next.js app uses", async () => {
  await using _context = await startSignedInServer();
  using shared = createProject("vite");
  using app = createProject("next");
  for (const [project, option, useClient] of [
    [shared, "--use-client", true],
    [app, "--no-use-client", false],
  ] as const) {
    expect(await add(project, "ui/dialog", option)).toMatchObject({
      exitCode: 0,
    });
    // A later command needs no option.
    expect(await add(project, "ui/separator")).toMatchObject({ exitCode: 0 });
    const files = readAll(project);
    expect(JSON.parse(files["ariakit.json"] ?? "")).toHaveProperty(
      "useClient",
      useClient,
    );
    const starts = Object.keys(files)
      .filter((path) => path.includes("components/ui/"))
      .filter((path) => files[path]?.startsWith('"use client";\n'))
      .map((path) => path.slice(path.lastIndexOf("/") + 1));
    const names = [
      "button.tsx",
      "dialog.tsx",
      "separator.tsx",
      "use-description.ts",
    ];
    expect(starts.sort()).toEqual(useClient ? names : []);
  }
});

test.each(["examples", "styles"])(
  "--import has no path for %s",
  async (kind) => {
    using folder = createFolder();
    expect(
      await add(folder, "dialog", "--import", `${kind}=@/a`),
    ).toMatchObject({
      exitCode: 1,
      stderr: expect.stringContaining("The kinds are components, utils."),
    });
  },
);

test.each(["components", "components/", "components=", "other=src"])(
  "--folder %s is wrong",
  async (value) => {
    using folder = createFolder();
    expect(await add(folder, "dialog", "--folder", value)).toMatchObject({
      exitCode: 1,
      stderr: expect.stringContaining("Write it as <kind>=<path>."),
    });
  },
);

test.each([
  ["a file with this name", `${ui}/button.tsx`],
  ["a stylesheet with this name", `${ui}/button.css`],
  ["a folder that our file would hide", `${ui}/button/index.tsx`],
  ["a file with another ending", `${ui}/button.js`],
])("%s is in the way", async (_, path) => {
  await using _context = await startSignedInServer();
  using project = createProject("vite");
  expect(await add(project, "ui/separator")).toMatchObject({ exitCode: 0 });
  project.write(path, "// Mine.\n");
  const before = readAll(project);
  const { exitCode, stderr } = await add(project, "ui/button");
  expect(exitCode).toBe(1);
  const name = path.replace("/index.tsx", "");
  expect(stderr).toContain(
    `error: These files are in the way of ours: ${name}.\n`,
  );
  expect(readAll(project)).toEqual(before);
});

test("the first add with --folder does not take an index.css", async () => {
  await using _context = await startSignedInServer();
  using project = createProject("vite");
  project.write("src/ui/index.css", "a {}\n");
  const before = readAll(project);
  const args = ["ui/button", "--folder", "components=src/ui"];
  expect(await add(project, ...args)).toMatchObject({
    exitCode: 1,
    stderr: expect.stringContaining("in the way of ours: src/ui/index.css."),
  });
  expect(readAll(project)).toEqual(before);
});

test("names the folder of an example that brings only a helper", async () => {
  await using _context = await startSignedInServer();
  using project = createProject("vite");
  const { stdout } = await add(project, "code-block");
  expect(stdout).toMatch(/^Added code-block to src\/components \(/);
  const helper = `${ui}/utils/highlight.server.ts`;
  rmSync(join(project.path, helper));
  const again = await add(project, "code-block");
  expect(again.stdout).toMatch(
    /^Added code-block to src\/components\/ui\/utils \(1 file, /,
  );
});

test("does not import the styles of a component that is gone", async () => {
  await using _context = await startSignedInServer();
  using project = createProject("vite");
  await add(project, "ui/button", "ui/dialog");
  const index = project.read(`${ui}/index.css`);
  const line = '@import "./dialog.css";\n';
  expect(index).toContain(line);
  // The person does not need the dialog any more.
  for (const name of ["dialog.tsx", "dialog.styles.ts", "dialog.css"]) {
    rmSync(join(project.path, ui, name));
  }
  project.write(`${ui}/index.css`, index.replace(line, ""));
  expect(await add(project, "ui/separator")).toMatchObject({ exitCode: 0 });
  const newIndex = project.read(`${ui}/index.css`);
  expect(newIndex).toContain('@import "./button.css";');
  expect(newIndex).not.toContain("dialog.css");
  // It can come back.
  expect(await add(project, "ui/dialog")).toMatchObject({ exitCode: 0 });
  expect(project.read(`${ui}/index.css`)).toContain(line);
});

test.each([
  ["another format of ariakit.json", (text: string) => text, "\t"],
  [
    "the line ends of Windows",
    (text: string) => text.replaceAll("\n", "\r\n"),
    2,
  ],
])("%s is no change", async (_name, change, indent) => {
  await using _context = await startSignedInServer();
  using project = createProject("vite");
  await add(project, "dialog");
  const config = JSON.parse(project.read("ariakit.json"));
  project.write("ariakit.json", JSON.stringify(config, null, indent));
  for (const [path, text] of Object.entries(readAll(project))) {
    project.write(path, change(text));
  }
  const before = readAll(project);
  const { exitCode, stdout } = await add(project, "dialog");
  expect(exitCode).toBe(0);
  expect(stdout).toMatch(/^dialog: all files are there already\.\nExample /);
  expect(stdout).not.toMatch(/^(Kept|Styles)/m);
  expect(readAll(project)).toEqual(before);
});

test("says so when only the import of the styles is new", async () => {
  await using _context = await startSignedInServer();
  using project = createProject("vite");
  const css = project.read("src/index.css");
  await add(project, "ui/button");
  project.write("src/index.css", css);
  const { stdout } = await add(project, "ui/button");
  expect(stdout).toMatch(
    /^ui\/button: all files are there already\.\nStyles    imported in /,
  );
  expect(project.read("src/index.css")).not.toBe(css);
});

test("does not change a stylesheet that is not UTF-8", async () => {
  await using _context = await startSignedInServer();
  using project = createProject("vite");
  const path = join(project.path, "src/index.css");
  // The `é` of an old encoding of Windows.
  const bytes = Buffer.from(
    '@import "tailwindcss";\n/* caf\xe9 */\n',
    "latin1",
  );
  writeFileSync(path, bytes);
  const before = readAll(project);
  const result = {
    exitCode: 1,
    stdout: "",
    stderr: expect.stringContaining(
      "error: src/index.css is not in UTF-8, so nothing was written. Save it in UTF-8 first.\nThen run the command again.\n",
    ),
  };
  expect(await add(project, "ui/button", "--dry-run")).toEqual(result);
  expect(await add(project, "ui/button")).toEqual(result);
  expect(readFileSync(path)).toEqual(bytes);
  expect(readAll(project)).toEqual(before);
});

test("says which license is for an example of Ariakit Plus", async () => {
  await using _context = await startSignedInServer({ plus: true });
  using project = createProject("vite");
  const args = ["dialog/wizard", "dialog"];
  const dryRun = await add(project, ...args, "--dry-run");
  const line = "License   Ariakit Plus for dialog/wizard\n";
  expect(dryRun.stdout).toContain(line);
  expect((await add(project, ...args)).stdout).toContain(line);
  using other = createProject("vite");
  const plus = await add(other, "navigation/steps");
  expect(plus.stdout).toContain(
    "License   Ariakit Plus for navigation/steps\n",
  );
  const free = await add(other, "navigation");
  expect(free.stdout).not.toContain("License");
  expect(plus.stdout).toMatch(/^Added navigation\/steps to src\/components \(/);
  expect(plus.stdout).not.toContain("brand color");
});

test("a name that is newer than the project writes nothing", async () => {
  await using context = await startSignedInServer();
  using project = createProject("vite");
  context.server.latest = "2026-12-01";
  await add(project, "ui/button");
  context.server.latest = "2026-12-15";
  const before = readAll(project);
  expect(before["ariakit.json"]).toContain('"version": "2026-12-01"');
  const { exitCode, stderr } = await add(project, "ui/button-group");
  expect(exitCode).toBe(2);
  expect(stderr).toContain("run: npx ariakit@latest update\n");
  expect(readAll(project)).toEqual(before);
  // A name of its version comes from this version.
  expect(await add(project, "ui/dialog")).toMatchObject({ exitCode: 0 });
  expect(project.read("ariakit.json")).toContain('"version": "2026-12-01"');
});

test.each([
  "tabs/nextjs",
  "https://next.ariakit.com/react/recipes/tabs/#nextjs",
])("names the example that is only to read (%s)", async (name) => {
  await using _context = await startSignedInServer();
  using project = createProject("vite");
  const before = readAll(project);
  const { exitCode, stderr } = await add(project, "dialog", name);
  expect(exitCode).toBe(1);
  expect(stderr).toContain("error: tabs/nextjs: This example is a folder");
  expect(stderr).toContain(
    "\nTo read it, run: npx ariakit@latest docs tabs/nextjs\n",
  );
  expect(readAll(project)).toEqual(before);
});

test("a package that is too old writes nothing", async () => {
  await using _context = await startSignedInServer();
  using project = createProject("vite");
  installPackage(project, "clava", "0.1.0");
  const packageJson = JSON.parse(project.read("package.json"));
  packageJson.dependencies.clava = "^0.1.0";
  project.write("package.json", JSON.stringify(packageJson));
  const before = readAll(project);
  const result = await add(project, "ui/button");
  expect(result).toEqual({
    exitCode: 2,
    stdout: "",
    stderr: `error: These packages are too old for our files: clava.
Run this in ${project.path}, and then run the command again:
  npm install "@ariakit/react@^0.4.45" "@ariakit/tailwind@^0.3.0" "clava@^0.7.5"
`,
  });
  expect(readAll(project)).toEqual(before);
});

test("a project without Tailwind CSS gets the link to its guide", async () => {
  await using context = await startSignedInServer();
  using project = createProject("vite");
  const packageJson = JSON.parse(project.read("package.json"));
  delete packageJson.dependencies.tailwindcss;
  delete packageJson.devDependencies.tailwindcss;
  project.write("package.json", JSON.stringify(packageJson));
  const { exitCode, stderr } = await add(project, "ui/button");
  expect(exitCode).toBe(1);
  expect(stderr).toMatch(
    /no Tailwind CSS\.\nThis guide of Tailwind CSS helps: https:\/\//,
  );
  // The person needs no account to read this.
  expect(context.server.requests).toEqual([]);
});

test("an app gets the path of the shared package with Tailwind CSS", async () => {
  await using _context = await startSignedInServer();
  using folder = createFolder();
  using project = createProject("vite");
  const app = { dependencies: { next: "16.0.0", react: "19.0.0" } };
  folder.write("package.json", '{ "workspaces": ["apps/*", "packages/*"] }');
  folder.write("package-lock.json", "{}");
  folder.write("apps/web/package.json", JSON.stringify(app));
  for (const [path, content] of Object.entries(readAll(project))) {
    folder.write(`packages/ui/${path}`, content);
  }
  const run = (path: string, cwd: string) =>
    runProgram(["add", "ui/dialog", "--no-install", "--cwd", cwd], {
      cwd: join(folder.path, path),
    });
  for (const [path, cwd, uiPath, isInstalled] of [
    ["", "apps/web", "packages/ui", false],
    ["apps/web", ".", "../../packages/ui", false],
    ["packages/ui/src", "../../../apps/web", "..", false],
    ["", "apps/web", "packages/ui", true],
  ] as const) {
    if (isInstalled) {
      // npm puts the packages of all others at the root.
      installPackage(folder, "tailwindcss", "4.3.3");
    }
    const { exitCode, stderr } = await run(path, cwd);
    expect(exitCode).toBe(1);
    expect(stderr).toContain(
      `${isInstalled ? "with --css" : "no Tailwind CSS"}.\nThese packages of the monorepo have Tailwind CSS. If your components are in one of them, run the command there:\n  --cwd ${uiPath}\nIf not, this guide`,
    );
  }
  const { exitCode, stdout } = await run("apps/web", "../../packages/ui");
  expect(exitCode).toBe(0);
  expect(stdout).toContain(
    '\n\nThe files that need it start with "use client", because apps/web uses Next.js.\n\n',
  );
  expect(folder.read(`packages/ui/${ui}/dialog.tsx`)).toMatch(
    /^"use client";\n/,
  );
});

test("a later add works without Tailwind CSS in the project", async () => {
  await using _context = await startSignedInServer({ plus: true });
  using folder = createFolder();
  using source = createProject("vite");
  const app = { dependencies: { "@acme/ui": "workspace:*", react: "19.0.0" } };
  folder.write("package.json", "{}");
  folder.write("pnpm-workspace.yaml", "packages:\n  - apps/*\n");
  folder.write("pnpm-lock.yaml", "");
  for (const [path, content] of Object.entries(readAll(source))) {
    folder.write(`apps/web/${path}`, content);
  }
  folder.write("apps/web/package.json", JSON.stringify(app));
  // This package brings Tailwind CSS.
  folder.write("apps/web/src/index.css", '@import "@acme/ui/globals.css";\n');
  const project = join(folder.path, "apps/web");
  const args = ["add", "ui/dialog", "--no-install"];
  const first = await runProgram(args, { cwd: project });
  expect(first.exitCode).toBe(1);
  expect(first.stderr).toContain("error: This project has no Tailwind CSS.");

  // The first add of the MCP server.
  const plan = await planAdd({
    client: "mcp",
    names: ["ui/button"],
    project,
    folders: { components: ui },
    css: "src/index.css",
    useClient: false,
  });
  if (!plan.ok) throw new Error(plan.message);
  for (const { path, text } of plan.value.write) {
    folder.write(`apps/web/${path}`, text);
  }
  const { exitCode, stdout, stderr } = await runProgram(args, { cwd: project });
  expect({ exitCode, stderr }).toEqual({ exitCode: 0, stderr: "" });
  expect(stdout).toContain(`Added ui/dialog to ${ui}`);
  expect(stdout).toContain("\npnpm add ");
  expect(stdout).not.toMatch(/tailwindcss|"react@/);
  expect(folder.read(`apps/web/${ui}/dialog.tsx`)).toContain("Dialog");
});

test("an app gets the path of the shared package with Tailwind CSS", async () => {
  await using _context = await startSignedInServer();
  using folder = createFolder();
  using project = createProject("vite");
  const app = { dependencies: { next: "16.0.0", react: "19.0.0" } };
  folder.write("package.json", '{ "workspaces": ["apps/*", "packages/*"] }');
  folder.write("package-lock.json", "{}");
  folder.write("apps/web/package.json", JSON.stringify(app));
  for (const [path, content] of Object.entries(readAll(project))) {
    folder.write(`packages/ui/${path}`, content);
  }
  const run = (path: string, cwd: string) =>
    runProgram(["add", "ui/dialog", "--no-install", "--cwd", cwd], {
      cwd: join(folder.path, path),
    });
  for (const [path, cwd, uiPath, isInstalled] of [
    ["", "apps/web", "packages/ui", false],
    ["apps/web", ".", "../../packages/ui", false],
    ["packages/ui/src", "../../../apps/web", "..", false],
    ["", "apps/web", "packages/ui", true],
  ] as const) {
    if (isInstalled) {
      // npm puts the packages of all others at the root.
      installPackage(folder, "tailwindcss", "4.3.3");
    }
    const { exitCode, stderr } = await run(path, cwd);
    expect(exitCode).toBe(1);
    expect(stderr).toContain(
      `${isInstalled ? "with --css" : "no Tailwind CSS"}.\nThese packages of the monorepo have Tailwind CSS. If your components are in one of them, run the command there:\n  --cwd ${uiPath}\nIf not, this guide`,
    );
  }
  const { exitCode, stdout } = await run("apps/web", "../../packages/ui");
  expect(exitCode).toBe(0);
  expect(stdout).toContain(
    '\n\nThe files that need it start with "use client", because apps/web uses Next.js.\n\n',
  );
  expect(folder.read(`packages/ui/${ui}/dialog.tsx`)).toMatch(
    /^"use client";\n/,
  );
});

test("a later add works without Tailwind CSS in the project", async () => {
  await using _context = await startSignedInServer({ plus: true });
  using folder = createFolder();
  using source = createProject("vite");
  const app = { dependencies: { "@acme/ui": "workspace:*", react: "19.0.0" } };
  folder.write("package.json", "{}");
  folder.write("pnpm-workspace.yaml", "packages:\n  - apps/*\n");
  folder.write("pnpm-lock.yaml", "");
  for (const [path, content] of Object.entries(readAll(source))) {
    folder.write(`apps/web/${path}`, content);
  }
  folder.write("apps/web/package.json", JSON.stringify(app));
  // This package brings Tailwind CSS.
  folder.write("apps/web/src/index.css", '@import "@acme/ui/globals.css";\n');
  const project = join(folder.path, "apps/web");
  const args = ["add", "ui/dialog", "--no-install"];
  const first = await runProgram(args, { cwd: project });
  expect(first.exitCode).toBe(1);
  expect(first.stderr).toContain("error: This project has no Tailwind CSS.");

  // The first add of the MCP server.
  const plan = await planAdd({
    client: "mcp",
    names: ["ui/button"],
    project,
    folders: { components: ui },
    css: "src/index.css",
    useClient: false,
  });
  if (!plan.ok) throw new Error(plan.message);
  for (const { path, text } of plan.value.write) {
    folder.write(`apps/web/${path}`, text);
  }
  const { exitCode, stdout, stderr } = await runProgram(args, { cwd: project });
  expect({ exitCode, stderr }).toEqual({ exitCode: 0, stderr: "" });
  expect(stdout).toContain(`Added ui/dialog to ${ui}`);
  expect(stdout).toContain("\npnpm add ");
  expect(stdout).not.toMatch(/tailwindcss|"react@/);
  expect(folder.read(`apps/web/${ui}/dialog.tsx`)).toContain("Dialog");
});

/** Lets a project have another version of Tailwind CSS. */
function setTailwindVersion(project: TestFolder, version: string) {
  const text = project.read("package.json");
  project.write(
    "package.json",
    text.replace(/"tailwindcss": ".+?"/, `"tailwindcss": "~${version}"`),
  );
  installPackage(project, "tailwindcss", version);
}

test.each([
  "@tailwind base;\n@tailwind utilities;\n",
  '@import "tailwindcss/base";\n@import "tailwindcss/utilities";\n',
])("Tailwind CSS 3 with %j gets the link to the upgrade", async (css) => {
  await using _context = await startSignedInServer();
  using project = createProject("vite");
  setTailwindVersion(project, "3.4.17");
  project.write("src/index.css", css);
  const before = readAll(project);
  const { exitCode, stderr } = await add(project, "ui/button");
  expect(exitCode).toBe(1);
  expect(stderr).toMatch(
    /^error: The Tailwind CSS of this project is too old\. Our files need >=4\.3\.3\.\n/,
  );
  expect(stderr).toContain("https://tailwindcss.com/docs/upgrade-guide");
  expect(readAll(project)).toEqual(before);
});

test("says what to do when no stylesheet imports Tailwind CSS", async () => {
  await using _context = await startSignedInServer();
  using project = createProject("vite");
  const css = '@import "@acme/ui/globals.css";\n\nbody {}\n';
  project.write("src/index.css", css);
  expect(await add(project, "ui/button")).toMatchObject({
    exitCode: 2,
    stderr: expect.stringMatching(
      /^error: No stylesheet imports Tailwind CSS\.\nAdd @import "tailwindcss";.*\n.* name it with --css\.\n$/,
    ),
  });
  const args = ["ui/button", "--css", "src/index.css"];
  expect(await add(project, ...args)).toMatchObject({ exitCode: 0 });
  const after = readAll(project);
  expect(after["src/index.css"]).toBe(
    '@import "@acme/ui/globals.css";\n@import "./components/ui/index.css";\n\nbody {}\n',
  );
  expect(await add(project, "ui/button")).toMatchObject({ exitCode: 0 });
  expect(readAll(project)).toEqual(after);
});

test("an older Tailwind CSS 4 needs only the newer package", async () => {
  await using _context = await startSignedInServer();
  using project = createProject("vite");
  setTailwindVersion(project, "4.1.18");
  project.write("src/admin.css", '@import "tailwindcss";');
  expect(await add(project, "ui/button")).toMatchObject({
    exitCode: 2,
    stderr: expect.stringContaining("  --css src/index.css\n"),
  });
  const args = ["ui/button", "--css", "src/index.css"];
  expect(await add(project, ...args)).toMatchObject({
    exitCode: 2,
    stderr: expect.stringMatching(
      /^error: These packages are too old for our files: tailwindcss\./,
    ),
  });
});

test("never writes through a link out of the project", async () => {
  await using _context = await startSignedInServer();
  using project = createProject("vite");
  using other = createFolder();
  const type = "junction";
  symlinkSync(other.path, join(project.path, "src/components"), type);
  const before = readAll(project);
  const { exitCode, stderr } = await add(project, "dialog");
  expect(exitCode).toBe(1);
  expect(stderr).toContain("leads out of the project.");
  expect(readAll(project)).toEqual(before);
  // What the error says to do.
  const folders = ["components=src/ui", "examples=src/examples"];
  const args = folders.flatMap((folder) => ["--folder", folder]);
  expect(await add(project, "dialog", ...args)).toMatchObject({ exitCode: 0 });
  expect(readAll(project)).toHaveProperty(["src/ui/dialog.tsx"]);
  expect(readAll(other)).toEqual({});
});

test("a link in the project is fine", async () => {
  await using _context = await startSignedInServer();
  using project = createProject("vite");
  const target = join(project.path, "shared");
  mkdirSync(target);
  symlinkSync(target, join(project.path, "src/components"), "junction");
  expect(await add(project, "ui/button")).toMatchObject({ exitCode: 0 });
  expect(readAll(project)).toHaveProperty(["shared/ui/button.tsx"]);
});

test("two at once both work", async () => {
  await using _context = await startSignedInServer();
  using project = createProject("vite");
  const results = await Promise.all([
    add(project, "ui/separator"),
    add(project, "ui/button"),
    add(project, "dialog"),
  ]);
  expect(results.map((result) => result.exitCode)).toEqual([0, 0, 0]);
  const { files } = JSON.parse(project.read("ariakit.json"));
  expect(files).toContain("components/separator.tsx");
  expect(files).toContain("components/dialog.tsx");
  const index = project.read(`${ui}/index.css`);
  expect(index.match(/button\.css/g)).toHaveLength(1);
  expect(index).toContain("dialog.css");
});

test.each([
  ["an edit of ariakit.json", ["ui/button"]],
  ["a new ariakit.json", []],
])("%s during the request stays", async (_name, names) => {
  await using context = await startSignedInServer();
  using project = createProject("vite");
  if (names.length) {
    expect(await add(project, ...names)).toMatchObject({ exitCode: 0 });
  }
  const text = "{}\n";
  const before = readAll(project);
  const { server } = context;
  server.requests.length = 0;
  server.heldPath = "/api/cli/v1/files";
  const adding = add(project, "ui/dialog");
  // The program must start first, which is slow on a busy machine.
  await expect.poll(() => server.requests, { timeout: 5_000 }).toHaveLength(1);
  project.write("ariakit.json", text);
  server.heldPath = null;
  expect(await adding).toEqual({
    exitCode: 1,
    stdout: "",
    stderr: `error: ariakit.json changed in the meantime, so nothing was written.
Run the command again.
`,
  });
  expect(readAll(project)).toEqual({ ...before, "ariakit.json": text });
});

// Windows has no such signal for one process.
test.skipIf(process.platform === "win32").each([
  ["SIGINT", 130],
  ["SIGTERM", 143],
] as const)("%s changes nothing", async (signal, exitCode) => {
  await using _context = await startSignedInServer();
  using project = createProject("vite");
  const before = readAll(project);
  const path = join(project.path, ".ariakit.lock");
  const lock = await acquireLock(path, { timeout: 0 });
  const result = await runAndStop(["add", "dialog", "--json"], {
    cwd: project.path,
    signal,
    isReady: (output) => output.includes("Waiting."),
  });
  expect(result).toEqual({
    exitCode,
    stdout: "",
    stderr: `Another command changes this project. Waiting.
Stopped, and nothing was written.
`,
  });
  await lock?.[Symbol.asyncDispose]();
  expect(readAll(project)).toEqual(before);
});

test("at the root of a monorepo, the person chooses the package", async () => {
  await using _context = await startSignedInServer();
  using folder = createFolder();
  using project = createProject("vite");
  folder.write("package.json", '{ "workspaces": ["apps/*"] }');
  for (const [path, content] of Object.entries(readAll(project))) {
    folder.write(`apps/web/${path}`, content);
  }
  const { exitCode, stderr } = await add(folder, "ui/button");
  expect(exitCode).toBe(1);
  expect(stderr).toContain("\n  --cwd apps/web\n");
  expect(Object.keys(readAll(folder))).not.toContain("ariakit.json");
  const chosen = await add(folder, "ui/button", "--cwd", "apps/web");
  expect(chosen.exitCode).toBe(0);
  expect(folder.read(`apps/web/${ui}/button.tsx`)).toContain("Button");
});

test.runIf(process.platform === "linux")(
  "Ctrl+C ends the program while it waits for the sign-in",
  async () => {
    await using context = await startSignedInServer();
    context.writeLogin({});
    using project = createProject("vite");
    const before = readAll(project);
    const args = ["add", "ui/button", "--cwd", project.path];
    await using terminal = await startInTerminal(args);
    await vi.waitFor(() =>
      expect(terminal.getOutput()).toContain("Press Ctrl+C to stop."),
    );
    terminal.pressCtrlC();
    expect(await terminal.exitCode).toBe(130);
    expect(readAll(project)).toEqual(before);
  },
);

test.skipIf(process.platform === "win32")(
  "Ctrl+C also ends a request without an answer",
  async () => {
    await using context = await startSignedInServer();
    using project = createProject("vite");
    const before = readAll(project);
    const path = "/api/cli/v1/files";
    context.server.heldPath = path;
    let time: number | undefined;
    const result = await runAndStop(["add", "dialog", "--json"], {
      cwd: project.path,
      isReady() {
        const { requests } = context.server;
        if (!requests.some((request) => request.path.startsWith(path))) {
          return false;
        }
        // A slow server is no other command, so there is no text about one.
        time ??= performance.now();
        return performance.now() - time > 1_200;
      },
    });
    expect(result).toEqual({
      exitCode: 130,
      stdout: "",
      stderr: "Stopped, and nothing was written.\n",
    });
    expect(readAll(project)).toEqual(before);
  },
);

test.skipIf(process.platform === "win32")(
  "Ctrl+C after the result changes nothing",
  async () => {
    await using _context = await startSignedInServer();
    using project = createProject("vite");
    const result = await runAndStop(
      ["add", "dialog", "--json", "--no-install"],
      {
        cwd: project.path,
        isReady: (output) => output.startsWith('{"ok"'),
      },
    );
    expect(result).toMatchObject({ exitCode: 0, stderr: "" });
    expect(JSON.parse(result.stdout)).toMatchObject({ ok: true });
  },
);

test("--json has the texts of the files only with --dry-run", async () => {
  await using _context = await startSignedInServer();
  using project = createProject("vite");
  const args = ["ui/button", "--json"];
  const dryRun = await add(project, ...args, "--dry-run");
  expect(JSON.parse(dryRun.stdout).value.write).toContainEqual({
    path: `${ui}/button.css`,
    text: expect.stringContaining("button"),
    before: null,
  });
  const { stdout, stderr } = await add(project, ...args);
  expect(stderr).toBe("");
  expect(JSON.parse(stdout).value.write).toContainEqual({
    path: `${ui}/button.css`,
  });
  expect(JSON.parse(stdout)).toMatchObject({
    ok: true,
    value: {
      project: project.path,
      items: [{ name: "ui/button", license: "MIT" }],
      from: null,
      to: "2026-12-15",
      install: { manager: "npm" },
    },
  });
});

// A test on Windows cannot send Ctrl+C.
test.skipIf(process.platform === "win32")(
  "Ctrl+C stops the formatter, and nothing changes",
  async () => {
    await using _context = await startSignedInServer();
    using project = createProject("vite");
    // It does not end before somebody stops it.
    addFakePrettier(
      project,
      `() => {
        require("node:fs").writeFileSync("started", "");
        for (;;);
      }`,
    );
    const before = readAll(project);
    const { exitCode, stderr } = await runAndStop(["add", "ui/button"], {
      cwd: project.path,
      isReady: () => existsSync(join(project.path, "started")),
    });
    expect(exitCode).toBe(130);
    expect(stderr).toMatch(/Stopped, and nothing was written\.\n$/);
    expect(readAll(project)).toEqual({ ...before, started: "" });
  },
);
