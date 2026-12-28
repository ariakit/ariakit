import { cpSync } from "node:fs";
import { join } from "node:path";
import { run } from "../../ariakit-scripts/src/cli-version-test/run.ts";
import { checkDialog, viteApp } from "./utils/dialog.ts";
import { applyEdits, getConflictEdit, getEditPath } from "./utils/edits.ts";
import { readFile, readFolder, writeFile } from "./utils/files.ts";
import { expect, test } from "./utils/fixtures.ts";
import { startMcp } from "./utils/mcp.ts";
import { allowCode, getCodePattern, givePlus, signUp } from "./utils/person.ts";
import {
  createProject,
  readPackageJson,
  serveProject,
} from "./utils/project.ts";
import { getSignIn, getValue, runWhenAllowed } from "./utils/results.ts";
import { signIn } from "./utils/sign-in.ts";
import { readGuides, readVersion, saveVersions } from "./utils/versions.ts";

test("an agent can add a component once the account has Plus", async ({
  page,
  folder,
  machine,
}) => {
  await saveVersions("second");
  const project = await createProject({
    kind: "vite",
    path: join(folder, "My project"),
    hasPackages: false,
  });
  const { path } = project;
  const files = readFolder(path);

  using oldEditor = await startMcp(machine, "2025-11-25");
  const tools = await oldEditor.listTools();
  expect(tools.map(({ name }) => name).sort()).toEqual([
    "add",
    "guide",
    "list",
    "read",
    "update",
  ]);
  const refused = await oldEditor.callTool("list", {});
  expect(refused.isError).toBe(true);

  // The terminal goes on with the code of the MCP server.
  const login = () => machine.runJson(path, "login");
  const { url, userCode } = getSignIn(await login());
  expect(refused.text).toContain(url);
  expect(refused.text).toMatch(getCodePattern(userCode));
  const email = await signUp(page, url);
  await allowCode(page, userCode, "Ariakit MCP server");
  await runWhenAllowed(login);

  const locked = await oldEditor.callTool("list", {});
  expect(locked.isError).toBe(true);
  expect(locked.text).toContain("The MCP server needs Ariakit Plus.");
  expect(locked.text).toContain("npx ariakit@latest list");
  getValue(await machine.runJson(path, "list"));
  const guideInput = { topic: "design" };
  const lockedGuide = await oldEditor.callTool("guide", guideInput);
  expect(lockedGuide.isError).toBe(true);
  expect(lockedGuide.text).toContain("The guides need Ariakit Plus.");

  givePlus(email);
  const guide = await oldEditor.callTool("guide", guideInput);
  const { design } = readGuides("second");
  expect(guide.isError).toBe(design == null);
  expect(guide.text).toBe(
    design?.trimEnd() ??
      "Unknown topic: design\nWithout a guide, go on with your task.",
  );
  const list = await oldEditor.callTool("list", {});
  expect(list.isError).toBe(false);
  expect(list.text).toContain("ui/dialog");
  expect(await oldEditor.close()).toEqual({ code: 0, wrongLines: [] });
  expect(readFolder(path)).toEqual(files);

  using newEditor = await startMcp(machine, "2026-07-28");
  const input = { names: ["ui/dialog"], project: path };
  const missing = await newEditor.callTool("add", input);
  expect(missing.isError).toBe(true);
  expect(missing.text).toContain('"folders"');
  expect(missing.text).toContain('"css"');
  expect(readFolder(path)).toEqual(files);
  const added = await newEditor.callTool("add", {
    ...input,
    folders: { components: "src/components/ui" },
    css: "src/index.css",
    useClient: false,
  });
  expect(added.isError).toBe(false);
  expect(added.text).toContain("ui/dialog");
  expect(await newEditor.close()).toEqual({ code: 0, wrongLines: [] });

  // It never installs. The agent installs what the project does not have.
  expect(readFile(path, "package.json")).toBe(files["package.json"]);
  const [, needs = ""] =
    /^The files need .*packages: (.+)$/m.exec(added.text) ?? [];
  const { dependencies, devDependencies } = readPackageJson(path);
  const packages = needs.split(", ").filter((item) => {
    const name = item.slice(0, item.lastIndexOf("@"));
    return !dependencies[name] && !devDependencies[name];
  });
  expect(packages).not.toEqual([]);
  await run("pnpm", ["add", ...packages], path);

  writeFile(path, "src/App.tsx", viteApp);
  using server = await serveProject(project);
  await checkDialog(page, server.url);
});

test("an agent updates a project as the command does", async ({
  page,
  folder,
  machine,
}) => {
  await saveVersions("first");
  const { email } = await signIn({ page, machine, path: folder });
  givePlus(email);
  const path = join(folder, "My project");
  await createProject({ kind: "vite", path });
  getValue(await machine.runJson(path, "add", "ui/dialog"));
  const edit = getConflictEdit();
  applyEdits(path, [edit]);
  const file = getEditPath(path, edit);
  const files = readFolder(path);
  const copyPath = join(folder, "My second project");
  cpSync(path, copyPath, { recursive: true, verbatimSymlinks: true });
  await saveVersions("first", "second");
  const { version } = readVersion("second").manifest;

  using editor = await startMcp(machine, "2026-07-28");
  const project = { project: path };
  const suggestion = "Ariakit has a newer version than this project.";
  const list = await editor.callTool("list", project);
  expect(list.text).toContain(suggestion);
  const secondList = await editor.callTool("list", project);
  expect(secondList.text).not.toContain(suggestion);

  const conflict = await editor.callTool("update", project);
  expect(conflict.isError).toBe(true);
  expect(conflict.text).toContain(`\n${file}\n`);
  expect(conflict.text).toContain("/* mine */");
  const input = { ...project, version, mine: [file] };
  const plan = await editor.callTool("update", input);
  expect(plan.isError).toBe(false);
  expect(readFolder(path)).toEqual(files);

  const done = await editor.callTool("update", { ...input, apply: true });
  expect(done.isError).toBe(false);
  expect(done.text).toContain(`Imports can be missing or double in ${file}.`);
  expect(await editor.close()).toEqual({ code: 0, wrongLines: [] });
  getValue(await machine.runJson(copyPath, "update", "--mine", file));
  expect(readFolder(path)).toEqual(readFolder(copyPath));
});
