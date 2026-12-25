import { existsSync } from "node:fs";
import { join } from "node:path";
import { expect, test } from "vitest";
import type { Plan } from "./protocol.ts";
import { createPackageManager } from "./test-utils/package-manager.ts";
import { runAndStop, runProgram } from "./test-utils/program.ts";
import { createFolder } from "./test-utils/project.ts";
import { startSignedInServer } from "./test-utils/sign-in.ts";
import {
  addFakePrettier,
  createUpdateProject,
} from "./test-utils/update-project.ts";
import type { UpdateProject } from "./test-utils/update-project.ts";

const oldVersion = "2026-12-01";
const newVersion = "2026-12-15";
const ids = ["components/dialog.tsx", "components/separator.tsx"] as const;

const install = `npm install "@ariakit/react@^0.4.45" "@ariakit/tailwind@^0.3.0" "clava@^0.7.5"`;

function createOldProject() {
  return createUpdateProject({ version: oldVersion, ids: [...ids] });
}

/** Runs `update` in a folder of the project, as a person can do. */
function update({ path }: UpdateProject, ...args: string[]) {
  return runProgram(["update", ...args], { cwd: `${path}/src` });
}

function edit(project: UpdateProject) {
  const path = project.getPath("components/separator.tsx");
  project.write(path, `// mine\n${project.read(path)}`);
  return path;
}

/** An edit in a function that the new version does not have in this file. */
function editGroup(project: UpdateProject) {
  const path = project.getPath("components/button.tsx");
  const text = project.read(path).replace(`role="group"`, `role="toolbar"`);
  project.write(path, text);
  return path;
}

test("updates our files and keeps an edit", async () => {
  await using _context = await startSignedInServer();
  using project = createOldProject();
  const path = edit(project);
  const edge = project.getPath("components/edge.ts");
  expect(await update(project, "--no-install")).toEqual({
    exitCode: 0,
    stdout: `Updated 4 files to version ${newVersion}.
Now install the packages:
${install}
Now run the type check of this project.
`,
    stderr: `Version ${newVersion} (from ${oldVersion}) changes 4 files.
Edits     yours stay in ${path}
Deleted   ${edge}
Packages  ${install}
`,
  });
  using other = createUpdateProject({ version: newVersion, ids: [...ids] });
  edit(other);
  expect(project.readAll()).toEqual({
    ...other.readAll(),
    "ariakit.json": expect.stringContaining(`"version": "${newVersion}"`),
  });

  const packageJson = JSON.parse(project.read("package.json"));
  Object.assign(packageJson.dependencies, {
    "@ariakit/react": "^0.4.45",
    "@ariakit/tailwind": "^0.3.0",
    clava: "^0.7.5",
  });
  project.write("package.json", JSON.stringify(packageJson));
  expect(await update(project)).toEqual({
    exitCode: 0,
    stdout: `This project has the newest version already, ${newVersion}.\n`,
    stderr: "",
  });
});

test("an edit of ariakit.json during the request stays", async () => {
  await using context = await startSignedInServer();
  using project = createOldProject();
  const config = project.readConfig();
  config.folders.examples = "src/demo";
  const text = JSON.stringify(config);
  const before = project.readAll();
  const { server } = context;
  server.heldPath = "/api/cli/v1/files";
  const updating = update(project, "--no-install");
  // The program must start first, which is slow on a busy machine.
  await expect.poll(() => server.requests, { timeout: 5_000 }).toHaveLength(1);
  project.write("ariakit.json", text);
  server.heldPath = null;
  expect(await updating).toEqual({
    exitCode: 1,
    stdout: "",
    stderr: `error: ariakit.json changed in the meantime, so nothing was written.
Run the command again.
`,
  });
  expect(project.readAll()).toEqual({ ...before, "ariakit.json": text });
});

test("installs the packages before it writes the files", async () => {
  await using _context = await startSignedInServer();
  using project = createOldProject();
  const path = project.getPath("components/edge.ts");
  // The new version does not have this file.
  using npm = createPackageManager(
    "npm",
    `log(existsSync(${JSON.stringify(path)}));`,
  );
  const { exitCode, stdout } = await update(project);
  expect({ exitCode, stdout }).toEqual({
    exitCode: 0,
    stdout: `Updated 4 files to version ${newVersion}.
Installed the packages.
Now run the type check of this project.
`,
  });
  expect(npm.getLog()).toEqual([expect.arrayContaining(["install"]), true]);
  expect(existsSync(join(project.path, path))).toBe(false);
});

// A test on Windows cannot send Ctrl+C.
test.skipIf(process.platform === "win32")(
  "Ctrl+C stops the formatter and writes nothing",
  async () => {
    await using _context = await startSignedInServer();
    using project = createOldProject();
    edit(project);
    // It does not end before somebody stops it.
    addFakePrettier(
      project,
      `() => {
        require("node:fs").writeFileSync("node_modules/started", "");
        for (;;);
      }`,
    );
    const files = project.readAll();
    const { exitCode, stderr } = await runAndStop(["update"], {
      cwd: project.path,
      isReady: () => existsSync(join(project.path, "node_modules/started")),
    });
    expect(exitCode).toBe(130);
    expect(stderr).toMatch(/Stopped, and nothing was written\.\n$/);
    project.remove("node_modules/started");
    expect(project.readAll()).toEqual(files);
  },
);

test("--dry-run shows the difference and writes nothing", async () => {
  await using _context = await startSignedInServer();
  using project = createOldProject();
  const files = project.readAll();
  const { exitCode, stdout, stderr } = await update(project, "--dry-run");
  expect({ exitCode, stderr }).toEqual({ exitCode: 0, stderr: "" });
  expect(stdout).toContain(`
--- a/src/components/ui/edge.ts
+++ /dev/null
@@ -1,6 +0,0 @@
-import { cv } from "clava";
`);
  // The difference is long, so the short text comes after it.
  const [, end] = stdout.split(`\n\nVersion ${newVersion} (from `);
  expect(end).toMatch(/^2026-12-01\) changes 4 files\.\n/);
  expect(end).toMatch(/\n\nNothing was written\.\n$/);
  expect(end).not.toContain("@@");
  expect(project.readAll()).toEqual(files);
});

test("--json prints the plan, and nothing for a person", async () => {
  await using _context = await startSignedInServer();
  using project = createOldProject();
  const path = edit(project);
  const dry = await update(project, "--dry-run", "--json");
  expect(dry).toMatchObject({ exitCode: 0, stderr: "" });
  const plan: Plan = JSON.parse(dry.stdout).value;
  expect(plan).toMatchObject({ kept: [path], conflicts: [] });
  expect(plan.write).toHaveLength(3);

  const done = await update(project, "--no-install", "--json");
  expect(done).toMatchObject({ exitCode: 0, stderr: "" });
  const { value } = JSON.parse(done.stdout);
  expect(value.write).toEqual(plan.write.map(({ path }) => ({ path })));
  for (const { path, text } of plan.write) {
    expect(project.read(path)).toBe(text);
  }
});

test("a conflict writes nothing and shows both sides", async () => {
  await using _context = await startSignedInServer();
  using project = createOldProject();
  const path = editGroup(project);
  const files = project.readAll();
  const { exitCode, stdout, stderr } = await update(project);
  expect({ exitCode, stdout }).toEqual({ exitCode: 2, stdout: "" });
  expect(stderr)
    .toBe(`Some of your edits do not fit version ${newVersion}, so nothing was written. Choose a side for the lines below. All other changes of both sides stay.

${path}
  line 17
  yours  /** Puts buttons next to each other. */
         export function ButtonGroup(props: ComponentProps<"div">) {
           const [variantProps, rest] = splitProps(props, edge);
           return <div role="toolbar" {...edge.jsx(variantProps)} {...rest} />;
         }

  new    (nothing)

error: The edits in 1 file do not fit the new version.
Run the command again with a choice for each of these files, --mine to keep yours or --new to take ours:
  --mine ${path}
`);
  expect(project.readAll()).toEqual(files);

  const json = await update(project, "--json");
  expect(json).toMatchObject({ exitCode: 2, stderr: "" });
  expect(JSON.parse(json.stdout)).toMatchObject({
    code: "CONFLICT",
    data: {
      conflicts: [{ path, kind: "lines", parts: [{ line: 17, new: "" }] }],
    },
  });
  expect(project.readAll()).toEqual(files);
});

test("--mine and --new choose a side for more than one file", async () => {
  await using _context = await startSignedInServer();
  using project = createOldProject();
  const button = editGroup(project);
  const css = project.getPath("styles/ui.css");
  const text = project.read(css);
  project.write(css, text.replace(/(--color-brand:).*/, "$1 red;"));
  const both = ["--no-install", "--mine", button, "--mine", css];
  const { exitCode, stderr } = await update(project, "--mine", css);
  expect(exitCode).toBe(2);
  expect(stderr).toContain(`\n  --mine ${button}\n`);
  expect(stderr).not.toContain(css);
  expect(stderr).toContain("Keep each --mine and --new");

  using other = createOldProject();
  for (const [path, text] of Object.entries(project.readAll())) {
    other.write(path, text);
  }
  const warning = `Imports can be missing or double in ${button}, ${css}.\n`;
  expect(await update(project, ...both)).toMatchObject({
    exitCode: 0,
    stdout: expect.stringContaining(warning),
  });
  expect(project.read(button)).toContain(`role="toolbar"`);
  expect(project.read(css)).toContain("--color-brand: red;");

  const args = both.map((arg) => arg.replace("--mine", "--new"));
  expect(await update(other, ...args)).toMatchObject({
    exitCode: 0,
    stdout: expect.stringContaining(warning),
  });
  expect(other.read(button)).not.toContain("ButtonGroup");
  expect(other.read(css)).not.toContain("red");
});

test("at the root of a monorepo, names only what it can update", async () => {
  using folder = createFolder();
  const react = JSON.stringify({ dependencies: { react: "19.0.0" } });
  folder.write("package.json", '{ "workspaces": ["apps/*", "packages/*"] }');
  folder.write("package-lock.json", "{}");
  folder.write("apps/web/package.json", react);
  folder.write("packages/ui/package.json", react);
  const message = `error: ${folder.path} is the root of a monorepo, and it has no React.
Run the command in the folder of your app, or name that folder with --cwd.
`;
  const run = () => runProgram(["update"], { cwd: folder.path });
  expect(await run()).toEqual({ exitCode: 1, stdout: "", stderr: message });
  folder.write("packages/ui/ariakit.json", "{}");
  expect((await run()).stderr).toBe(
    `${message}These packages of the monorepo have an ariakit.json:\n  --cwd packages/ui\n`,
  );
});

test("the help says what happens with an edit", async () => {
  const { exitCode, stdout } = await runProgram(["update", "--help"]);
  expect(exitCode).toBe(0);
  expect(stdout).toContain("Usage: ariakit update [options]\n");
  expect(stdout).toContain("Your edits stay.");
  expect(stdout).toContain("starts at the folder of the project.");
  expect(stdout).not.toContain("default:");
});

test("says that a formatter runs when it takes a while", async () => {
  await using _context = await startSignedInServer();
  using project = createOldProject();
  addFakePrettier(
    project,
    // Only the first text takes long, so that the test does not.
    `(() => {
      let delay = 1_500;
      return async (text) => {
        await new Promise((resolve) => setTimeout(resolve, delay));
        delay = 0;
        return text;
      };
    })()`,
  );
  const { stderr } = await update(project, "--dry-run");
  expect(stderr).toBe("Formatting the files with Prettier.\n");
  const json = await update(project, "--dry-run", "--json");
  expect(json).toMatchObject({ exitCode: 0, stderr: "" });
});
