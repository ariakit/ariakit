import { cpSync } from "node:fs";
import { join } from "node:path";
import {
  CommandError,
  run,
} from "../../ariakit-scripts/src/cli-version-test/run.ts";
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
import { expect, test } from "./utils/fixtures.ts";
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

/** The first line of each type error in a project. */
async function getTypeErrors(path: string) {
  try {
    await run("pnpm", ["exec", "tsc", "-b", "--pretty", "false"], path);
    return [];
  } catch (error) {
    if (!(error instanceof CommandError)) throw error;
    const errors = error.message.match(/^\S+\(\d+,\d+\): error .*$/gm);
    // Another failure is no type error.
    if (!errors) throw error;
    return errors;
  }
}

/** The imports at the start of one of our files. */
function getImportsText(text: string) {
  return text.slice(0, text.indexOf("\n\n") + 1);
}

test("an update keeps five edits", async ({ page, folder, machine }) => {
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
  // With our lines in place of theirs, the file is ours again. One more line
  // end, because the lines can be the last ones of the file.
  const otherParts = `${readFile(path, file)}\n`.split(`${part.mine}\n`);
  expect(otherParts).toHaveLength(2);
  // Our version can also remove the lines, and then the file is in `mine`.
  const text = otherParts.join(part.new && `${part.new}\n`);
  writeFile(path, file, text.slice(0, -1));
  const config = projectConfigSchema.parse(readJson(path, "ariakit.json"));
  expect(config.mine ?? [edit.id]).toEqual([edit.id]);
  writeJson(path, "ariakit.json", { ...config, mine: undefined });
  await checkSameFiles(path, newPath);
});

// The first version has the style recipe of a component in a file of its own,
// and the second one has both in one file.
test("a person keeps their import when two files become one", async ({
  page,
  folder,
  machine,
}) => {
  await saveVersions("first");
  await signIn({ page, machine, path: folder });
  const path = join(folder, "My project");
  await createProject({ kind: "vite", path });
  getValue(await machine.runJson(path, "add", "ui/button"));
  const file = "src/components/ui/button.tsx";
  const styleFile = "src/components/ui/button.styles.ts";
  const styleImport = 'from "./button.styles.ts";\n';
  // An import with a name needs a second edit, which can meet our new code.
  const ownImport = 'import "../../own.ts";\n';
  const text = readFile(path, file);
  expect(text).toContain(styleImport);
  writeFile(path, file, text.replace(styleImport, styleImport + ownImport));
  writeFile(path, "src/own.ts", "export const own = 1;\n");
  expect(await getTypeErrors(path)).toEqual([]);
  await saveVersions("first", "second");

  const [conflict, ...others] = getConflicts(
    await machine.runJson(path, "update"),
  );
  expect(others).toEqual([]);
  expect(conflict).toMatchObject({ path: file, kind: "lines" });
  const newLines = conflict?.parts.map((part) => part.new).join("\n") ?? "";
  const args = ["update", "--new", file, "--dry-run"] as const;
  const { write } = getValue(await machine.runJson<Plan>(path, ...args));
  const newFile = write.find((other) => other.path === file);
  if (!newFile) throw new Error(`The update does not write ${file}`);
  const { exitCode, stdout } = await machine.run(
    path,
    "update",
    "--mine",
    file,
  );
  expect(exitCode).toBe(0);
  expect(stdout).toContain(`Imports can be missing or double in ${file}.`);
  expect(readFolder(path)).not.toHaveProperty([styleFile]);
  const mine = readFile(path, file);
  expect(mine).toContain(ownImport);
  // The names of the old file are in this one now, so nothing imports them.
  expect(mine).not.toContain('"./button.');

  // Only names of the side that the person did not take are missing.
  const errors = await getTypeErrors(path);
  const missing = errors.flatMap(
    (error) => /Cannot find name '(\w+)'/.exec(error)?.[1] ?? [],
  );
  expect(missing).not.toHaveLength(0);
  expect(missing.filter((name) => !newLines.includes(name))).toEqual([]);
  expect(errors.filter((error) => !error.startsWith(`${file}(`))).toEqual([]);

  // The person adds our imports, and everything fits.
  const newImports = getImportsText(newFile.text) + ownImport;
  writeFile(path, file, mine.replace(getImportsText(mine), newImports));
  expect(await getTypeErrors(path)).toEqual([]);
});
