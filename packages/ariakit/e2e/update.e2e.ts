import { cpSync } from "node:fs";
import { join } from "node:path";
import { run } from "../../ariakit-scripts/src/cli-version-test/run.ts";
import { projectConfigSchema } from "../src/protocol.ts";
import type { Plan } from "../src/protocol.ts";
import { checkDialog, viteApp } from "./utils/dialog.ts";
import {
  applyEdits,
  editedNames,
  getConflictEdit,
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
 * Makes a project with components of the newest version, and with edits and a
 * formatter of the person.
 */
async function createEditedProject({
  path,
  machine,
  edits,
}: CreateEditedProjectParams) {
  const project = await createProject({
    kind: "vite",
    path,
    // The packages of the first version, so that an update has to install the
    // new ones. It does not remove the old ones, because the person's own files
    // may import them, so a new project, which the tests compare with an
    // updated one, starts with them too.
    hasPackages: false,
    dependencies: readVersion("first").manifest.packages,
    devDependencies: { prettier: "3.10.3" },
  });
  getValue(await machine.runJson(path, "add", ...editedNames));
  // The edits are lines in our format, which `add` keeps without options.
  applyEdits(path, edits);
  writeJson(path, ".prettierrc", { semi: false, singleQuote: true });
  await format(path);
  return project;
}

function format(path: string) {
  return run("pnpm", ["exec", "prettier", "--write", "src"], path);
}

/** The end of the imports of a stylesheet. Our theme comes after them. */
function getImportsEnd(css: string) {
  const last = [...css.matchAll(/^@import [^;]+;$/gm)].at(-1);
  if (!last) throw new Error("The stylesheet has no import");
  return last.index + last[0].length;
}

interface CheckSameFilesParams {
  path: string;
  newPath: string;
  /** The files of the updated project before the update. */
  files: Record<string, string>;
}

/**
 * Checks that an updated project is the same as a new one, byte for byte, when
 * both have the same edits, except for the theme. Only the new one has always
 * had this version.
 */
async function checkSameFiles({ path, newPath, files }: CheckSameFilesParams) {
  const name = "ariakit.json";
  const config = readJson(path, name);
  expect(config).toEqual(readJson(newPath, name));
  const { css: cssPath } = projectConfigSchema.parse(config);
  const newFiles = readFolder(newPath);
  const newCss = newFiles[cssPath];
  const oldCss = files[cssPath];
  if (newCss == null) throw new Error("The new project has no stylesheet");
  if (oldCss == null) throw new Error("The project had no stylesheet");
  // The theme belongs to the person after the first `add`, so an update leaves
  // it as it was, also when our theme changed.
  const css =
    newCss.slice(0, getImportsEnd(newCss)) +
    oldCss.slice(getImportsEnd(oldCss));
  expect(readFolder(path)).toEqual({
    ...newFiles,
    [name]: expect.any(String),
    [cssPath]: css,
  });
  // So a component must not need a new variable of our theme.
  const variables = newCss.match(/--[\w-]+(?=:)/g) ?? [];
  expect(variables).toContain("--color-brand");
  expect(variables.filter((name) => !oldCss.includes(`${name}:`))).toEqual([]);
}

test("an update keeps five edits", async ({ page, folder, machine }) => {
  const edits = await getSafeEdits();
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
  const editPaths = edits.map((edit) => edit.path);
  expect(kept.sort()).toEqual(editPaths.sort());
  await checkSameFiles({ path, newPath, files });

  writeFile(path, "src/App.tsx", viteApp);
  using server = await serveProject(project);
  await checkDialog(page, server.url);
});

test("a person chooses a side for a conflict", async ({
  page,
  folder,
  machine,
}) => {
  const edit = await getConflictEdit();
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
  const file = edit.path;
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
  await checkSameFiles({ path: copyPath, newPath, files });

  getValue(await machine.runJson(path, "update", "--mine", file));
  // With our lines in place of theirs, the file is ours again. One more line
  // end, because the lines can be the last ones of the file.
  const otherParts = `${readFile(path, file)}\n`.split(`${part.mine}\n`);
  expect(otherParts).toHaveLength(2);
  // Our version can also remove the lines. Then the formatter removes one of
  // the two empty lines around them.
  const text = otherParts.join(part.new && `${part.new}\n`);
  writeFile(path, file, text.slice(0, -1));
  await format(path);
  await checkSameFiles({ path, newPath, files });
});

test("an edit stays after an update and a later add", async ({
  page,
  folder,
  machine,
}) => {
  await saveVersions("first");
  await signIn({ page, machine, path: folder });
  const path = join(folder, "My project");
  const project = await createProject({ kind: "vite", path });
  getValue(await machine.runJson(path, "add", "ui/button"));
  const file = "src/components/ui/button.tsx";
  const text = readFile(path, file);
  expect(text).toContain('"ui-spacing-em"');
  writeFile(
    path,
    file,
    text.replace('"ui-spacing-em"', '"mine ui-spacing-em"'),
  );
  await saveVersions("first", "second");

  const { kept } = getValue(await machine.runJson<Plan>(path, "update"));
  expect(kept).toEqual([file]);
  expect(readJson(path, "ariakit.json")).toMatchObject({
    version: readVersion("second").manifest.version,
  });
  // The dialog needs a part of the edited code.
  const args = ["add", "ui/dialog", "--edited", "split"];
  getValue(await machine.runJson(path, ...args));
  const files = Object.entries(readFolder(path)).filter(([name]) =>
    name.startsWith("src/components/ui/"),
  );
  const code = files.map(([, text]) => text).join("\n");
  expect(code).toContain('"mine ui-spacing-em"');

  writeFile(path, "src/App.tsx", viteApp);
  using server = await serveProject(project);
  await checkDialog(page, server.url);
});
