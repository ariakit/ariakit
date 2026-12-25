import { cpSync } from "node:fs";
import { join } from "node:path";
import { run } from "../../../app/scripts/cli-version-test/run.ts";
import type { Plan } from "../src/protocol.ts";
import { projectConfigSchema } from "../src/protocol.ts";
import { checkDialog, viteApp } from "./utils/dialog.ts";
import {
  applyEdits,
  getConflictEdit,
  getEditPath,
  getSafeEdits,
} from "./utils/edits.ts";
import type { Edit } from "./utils/edits.ts";
import {
  readFile,
  readFolder,
  readJson,
  writeFile,
  writeJson,
} from "./utils/files.ts";
import { expect, test, waitForAreas } from "./utils/fixtures.ts";
import type { Machine } from "./utils/machine.ts";
import { createProject, serveProject } from "./utils/project.ts";
import { getConflicts, getValue } from "./utils/results.ts";
import { signIn } from "./utils/sign-in.ts";
import { readVersion, saveVersions } from "./utils/versions.ts";

interface CreateEditedProjectParams {
  path: string;
  machine: Machine;
  edits: Edit[];
}

/**
 * Makes a project with the dialog of the newest version, and with edits and a
 * formatter of the person.
 */
async function createEditedProject({
  path,
  machine,
  edits,
}: CreateEditedProjectParams) {
  const devDependencies = { prettier: "3.10.3" };
  const project = await createProject({ kind: "vite", path, devDependencies });
  writeJson(path, ".prettierrc", { semi: false, singleQuote: true });
  getValue(await machine.runJson(path, "add", "ui/dialog"));
  applyEdits(path, edits);
  await format(path);
  return project;
}

function format(path: string) {
  return run("pnpm", ["exec", "prettier", "--write", "src"], path);
}

/**
 * Checks that an updated project is the same as a new one, byte for byte, when
 * both have the same edits. Only the new one has always had this version.
 */
async function checkSameFiles(path: string, newPath: string) {
  const name = "ariakit.json";
  const config = projectConfigSchema.parse(readJson(newPath, name));
  expect(readJson(path, name)).toEqual({
    ...config,
    earlier: [readVersion("first").manifest.version],
  });
  const files = { ...readFolder(newPath), [name]: expect.any(String) };
  // An update formats each file that it changes, but not this list.
  const indexCss = `${config.folders.styles}/index.css`;
  expect(readFolder(path)).toEqual({
    ...files,
    [indexCss]: expect.any(String),
  });
  await format(path);
  expect(readFolder(path)).toEqual(files);
}

test("an update keeps five edits", async ({ page, folder, machine }) => {
  waitForAreas("CLI", "Server", "Update");
  const edits = getSafeEdits();
  expect(edits).toHaveLength(5);
  await saveVersions("first");
  await signIn({ page, machine, path: folder });
  const path = join(folder, "My project");
  const project = await createEditedProject({ path, machine, edits });
  const files = readFolder(path);
  await saveVersions("first", "second");
  const newPath = join(folder, "New project");
  await createEditedProject({ path: newPath, machine, edits });

  const update = (...args: string[]) =>
    machine.runJson<Plan>(path, "update", ...args);
  getValue(await update("--dry-run"));
  expect(readFolder(path)).toEqual(files);
  const { kept } = getValue(await update());
  const editPaths = edits.map((edit) => getEditPath(path, edit));
  expect(kept.sort()).toEqual(editPaths.sort());
  await checkSameFiles(path, newPath);

  writeFile(path, "src/App.tsx", viteApp);
  using server = await serveProject(project);
  await checkDialog(page, server.url);
});

test("a person chooses a side for a conflict", async ({
  page,
  folder,
  machine,
}) => {
  waitForAreas("CLI", "Server", "Update");
  const edit = getConflictEdit();
  await saveVersions("first");
  await signIn({ page, machine, path: folder });
  const path = join(folder, "My project");
  await createEditedProject({ path, machine, edits: [edit] });
  const files = readFolder(path);
  await saveVersions("first", "second");
  const newPath = join(folder, "New project");
  await createEditedProject({ path: newPath, machine, edits: [] });

  const conflicts = getConflicts(await machine.runJson(path, "update"));
  expect(readFolder(path)).toEqual(files);
  const file = getEditPath(path, edit);
  expect(conflicts).toEqual([
    { path: file, kind: "lines", parts: [expect.anything()] },
  ]);
  const [part] = conflicts.flatMap(({ parts }) => parts);
  if (!part) throw new Error("The conflict has no lines");
  expect(part.mine).toContain("/* mine */");
  const lines = readFile(path, file)
    .split("\n")
    .slice(part.line - 1);
  expect(lines.join("\n").startsWith(part.mine)).toBe(true);

  const copyPath = join(folder, "My second project");
  cpSync(path, copyPath, { recursive: true, verbatimSymlinks: true });
  getValue(await machine.runJson(copyPath, "update", "--new", file));
  await checkSameFiles(copyPath, newPath);

  getValue(await machine.runJson(path, "update", "--mine", file));
  const newParts = readFile(newPath, file).split(part.new);
  expect(newParts).toHaveLength(2);
  writeFile(newPath, file, newParts.join(part.mine));
  await checkSameFiles(path, newPath);
});
