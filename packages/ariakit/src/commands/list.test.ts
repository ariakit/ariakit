import { join } from "node:path";
import { expect, test } from "vitest";
import { formatConfig } from "../config.ts";
import { quote } from "../next-steps.ts";
import type { ProjectConfig } from "../protocol.ts";
import { getList } from "../requests.ts";
import { getVersion } from "../test-utils/fixtures.ts";
import { runAndStop, runProgram } from "../test-utils/program.ts";
import { createFolder, createProject } from "../test-utils/project.ts";
import { startSignedInServer } from "../test-utils/sign-in.ts";

const config: ProjectConfig = {
  format: 1,
  version: "2026-12-01",
  css: "src/index.css",
  earlier: [],
  folders: {
    examples: "src/components",
    components: "src/components/ui",
    styles: "src/components/ui",
    utils: "src/components/ui/utils",
  },
  endings: "keep",
  useClient: false,
  files: [],
};

function createMonorepo() {
  const folder = createFolder();
  folder.write("package.json", JSON.stringify({ workspaces: ["apps/*"] }));
  const react = JSON.stringify({ dependencies: { react: "19.2.0" } });
  folder.write("apps/web/package.json", react);
  folder.write("apps/web/ariakit.json", formatConfig(config));
  folder.write("apps/web/src/main.tsx", "");
  return folder;
}

test("list prints all names and titles", async () => {
  await using _context = await startSignedInServer();
  using folder = createFolder();
  const { exitCode, stdout, stderr } = await runProgram(["list"], {
    cwd: folder.path,
  });
  expect(exitCode).toBe(0);
  expect(stderr).toBe("");
  // Each group has its own names, and each name is there once.
  const { groups, items } = getVersion("2026-12-15").manifest;
  const blocks = stdout.trimEnd().split("\n\n");
  const hint = "See when to use each one with: npx ariakit@latest list <group>";
  expect(blocks.pop()).toBe(hint);
  const names = blocks.map((block) => {
    const [title = "", ...lines] = block.split("\n");
    return [title, lines.map((line) => line.replace(/ \(.+\)$/, ""))];
  });
  expect(names).toEqual(
    Object.entries(groups).map(([group, { title }]) => [
      `${title} (group ${group})`,
      Object.entries(items)
        .filter(([, item]) => item.group === group)
        .map(([name, item]) => `  ${name}: ${item.title}`),
    ]),
  );
  expect(stdout).toContain("  dialog/wizard: Wizard (Ariakit Plus)\n");
  expect(stdout).toContain(
    "  tabs/nextjs: Tabs with the Next.js App Router (only to read)\n",
  );
});

test("list says when to use each name of a group", async () => {
  await using _context = await startSignedInServer();
  using folder = createFolder();
  const { stdout } = await runProgram(["list", "Dialog"], {
    cwd: folder.path,
  });
  expect(stdout).toBe(`Dialog (group dialog)
  dialog: Dialog
    Use it to ask a person before you delete something.
  dialog/side-sheet: Side sheet
    Use it for filters or settings next to the page.
  dialog/wizard: Wizard (Ariakit Plus)
    Use it for a long form with several steps.

Read one with: npx ariakit@latest docs <name>
`);
});

test("list has the names of the version of the project", async () => {
  await using _context = await startSignedInServer();
  using project = createProject("vite");
  const newest = await runProgram(["list"], { cwd: project.path });
  expect(newest.stdout).toContain("ui/button-group");
  expect(newest.stdout).not.toContain("This project");

  project.write("ariakit.json", formatConfig(config));
  // Also from a folder in the project, and from outside of it.
  const inside = await runProgram(["list"], { cwd: `${project.path}/src` });
  using folder = createFolder();
  const outside = await runProgram(["list", "--cwd", project.path], {
    cwd: folder.path,
  });
  // A command to copy looks at the same project.
  const cwd = ` --cwd ${quote(project.path)}`;
  expect(outside.stdout.replaceAll(cwd, "")).toBe(inside.stdout);
  expect(outside.stdout).toContain(`list${cwd} <group>`);
  expect(inside.exitCode).toBe(0);
  expect(inside.stdout).not.toContain("ui/button-group");
  expect(
    inside.stdout.endsWith(`

This project has the version 2026-12-01. The newest version can have more names. Get it with: npx ariakit@latest update
`),
  ).toBe(true);
});

test("list prints the answer of the server with --json", async () => {
  await using context = await startSignedInServer();
  using folder = createFolder();
  const options = { cwd: folder.path };
  const list = await runProgram(["list", "tabs", "--json"], options);
  expect(list).toMatchObject({ exitCode: 0, stderr: "" });
  expect(context.server.requests).toHaveLength(1);
  const answer = await getList({ client: "cli", group: "tabs" });
  expect(JSON.parse(list.stdout)).toEqual(answer);
  expect(answer).toMatchObject({ value: { items: [{ name: "tabs/nextjs" }] } });
  context.server.error = "LIMIT";
  const limit = await runProgram(["list", "--json"], options);
  expect(limit).toMatchObject({ exitCode: 1, stderr: "" });
  expect(JSON.parse(limit.stdout)).toMatchObject({ ok: false, code: "LIMIT" });
});

test("list names similar groups", async () => {
  await using _context = await startSignedInServer();
  using folder = createFolder();
  expect(await runProgram(["list", "dia"], { cwd: folder.path })).toEqual({
    exitCode: 1,
    stdout: "",
    stderr: `error: Unknown group: dia
Similar groups: dialog
For all names, run: npx ariakit@latest list
`,
  });
});

test("list names the command for a name that is no group", async () => {
  await using _context = await startSignedInServer();
  using project = createProject("vite");
  const args = ["list", "Dialog/Settings", "--cwd", "."];
  expect(await runProgram(args, { cwd: project.path })).toEqual({
    exitCode: 1,
    stdout: "",
    stderr: `error: Unknown group: dialog/settings
To read an example or a UI component, run: npx ariakit@latest docs --cwd . dialog/settings
For all names, run: npx ariakit@latest list --cwd .
`,
  });
});

test("list starts the sign-in", async () => {
  await using context = await startSignedInServer();
  context.writeLogin({});
  const { exitCode, stdout, stderr } = await runProgram(["list"]);
  expect({ exitCode, stdout }).toEqual({ exitCode: 2, stdout: "" });
  expect(stderr).toContain("allow the code BCDFGHJK");
});

test("a broken ariakit.json and a wrong folder are errors", async () => {
  await using _context = await startSignedInServer();
  using project = createProject("vite");
  project.write("ariakit.json", "{");
  expect(await runProgram(["list"], { cwd: project.path })).toMatchObject({
    exitCode: 1,
    stderr: expect.stringMatching(/^error: ariakit\.json is broken\. Line 1: /),
  });
  const cwd = join(project.path, "nowhere");
  expect(await runProgram(["list", "--cwd", cwd])).toMatchObject({
    exitCode: 1,
    stdout: "",
    stderr: expect.stringContaining(`error: There is no folder ${cwd}.\n`),
  });
});

test("list shows the newest version at the root of a monorepo", async () => {
  await using _context = await startSignedInServer();
  using monorepo = createMonorepo();
  const { path } = monorepo;
  const root = await runProgram(["list"], { cwd: path });
  expect(root).toMatchObject({ exitCode: 0, stderr: "" });
  expect(root.stdout).toContain("ui/button-group");
  const web = quote(join("apps", "web"));
  const hint = `\n\nFor the version of a project, use --cwd: ${web}\n`;
  expect(root.stdout.endsWith(hint)).toBe(true);
  // The nearest project of a folder in it, and of `--cwd`.
  const inside = await runProgram(["list"], { cwd: `${path}/apps/web/src` });
  const named = await runProgram(["list", "--cwd", "apps/web"], { cwd: path });
  for (const { exitCode, stdout } of [inside, named]) {
    expect(exitCode).toBe(0);
    expect(stdout).not.toContain("ui/button-group");
    expect(stdout).toContain("This project has the version 2026-12-01.");
  }
  expect(named.stdout).toContain(
    "ariakit@latest list --cwd apps/web <group>\n",
  );
  const docs = await runProgram(["docs", "ui/button"], { cwd: path });
  expect(docs.exitCode).toBe(0);
  expect(docs.stdout.endsWith(hint)).toBe(true);
  // A folder that is in no project, and a path with a space.
  monorepo.write("notes/a.md", "");
  monorepo.write(
    "apps/my shop/package.json",
    monorepo.read("apps/web/package.json"),
  );
  const notes = await runProgram(["list"], { cwd: `${path}/notes` });
  const paths = ["my shop", "web"].map((name) =>
    quote(join("..", "apps", name)),
  );
  expect(notes.stdout).toContain(`use --cwd: ${paths.join(", ")}\n`);
});

test("list names no project when a monorepo has none with React", async () => {
  await using _context = await startSignedInServer();
  using folder = createFolder();
  folder.write("package.json", JSON.stringify({ workspaces: ["apps/*"] }));
  const result = await runProgram(["list"], { cwd: folder.path });
  expect(result).toMatchObject({ exitCode: 0, stderr: "" });
  expect(result.stdout).not.toContain("--cwd");
});

test("the folder of --cwd must be a project", async () => {
  await using context = await startSignedInServer();
  using monorepo = createMonorepo();
  using folder = createFolder();
  const root = await runProgram(["list", "--cwd", "."], {
    cwd: monorepo.path,
  });
  expect(root).toMatchObject({
    exitCode: 1,
    stdout: "",
    stderr: expect.stringContaining("is the root of a monorepo"),
  });
  const empty = await runProgram(["docs", "dialog", "--cwd", folder.path]);
  expect(empty).toMatchObject({
    exitCode: 1,
    stdout: "",
    stderr: expect.stringContaining("There is no package.json in"),
  });
  expect(context.server.requests).toEqual([]);
});

test("list and docs work without the things that our files need", async () => {
  await using _context = await startSignedInServer();
  using folder = createFolder();
  const dependencies = { react: "17.0.2", tailwindcss: "3.4.17" };
  folder.write("package.json", JSON.stringify({ dependencies }));
  const options = { cwd: folder.path };
  for (const args of [["list"], ["docs", "dialog"]]) {
    expect(await runProgram(args, options)).toMatchObject({
      exitCode: 0,
      stderr: "",
    });
  }
});

test.skipIf(process.platform === "win32").each([["list"], ["docs dialog"]])(
  "Ctrl+C stops %s",
  async (command) => {
    await using context = await startSignedInServer();
    using folder = createFolder();
    const { server } = context;
    const args = command.split(" ");
    server.heldPath = `/api/cli/v1/${args[0]}`;
    const result = await runAndStop(args, {
      cwd: folder.path,
      isReady: () => server.requests.length > 0,
    });
    expect(result).toEqual({ exitCode: 130, stdout: "", stderr: "Stopped.\n" });
  },
);
