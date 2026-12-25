import { placePath } from "../../src/place-files.ts";
import type { FileId } from "../../src/protocol.ts";
import { projectConfigSchema } from "../../src/protocol.ts";
import { readFile, readJson, writeFile } from "./files.ts";
import { getFileIds, readVersion } from "./versions.ts";

/** Replaces one line of one of our files. */
export interface Edit {
  id: FileId;
  line: string;
  text: string;
}

function isOnce(lines: string[], line: string) {
  return lines.indexOf(line) === lines.lastIndexOf(line);
}

/** The end of the code before a line, when an empty line is between them. */
function getCodeBefore(lines: string[], line: string) {
  const index = lines.indexOf(line);
  if (lines[index - 1] !== "") return;
  // More than one line, because most declarations have the same last line.
  return lines.slice(Math.max(0, index - 5), index).join("\n");
}

function getImports(lines: string[]) {
  return lines.join("\n").match(/^import [^;]*;$/gm) ?? [];
}

/** The files of the dialog, with their lines in both versions. */
function getDialogFiles() {
  const first = readVersion("first");
  const second = readVersion("second");
  return getFileIds(first.manifest, "ui/dialog").flatMap((id) => {
    const lines = first.files[id]?.split("\n");
    const newLines = second.files[id]?.split("\n");
    if (!lines || !newLines) return [];
    const isChanged = first.files[id] !== second.files[id];
    return { id, lines, newLines, isChanged };
  });
}

/**
 * Makes one edit in each of five files. Four of them are different in the
 * second version, and one is a CSS file. The new code goes to a place with the
 * same code before it in both versions, so an update must keep it.
 */
export function getSafeEdits() {
  const start = /^(?:export|function|const|\/\*|@)/;
  const edits = getDialogFiles().flatMap((file) => {
    const { id, lines, newLines, isChanged } = file;
    const line = lines.find((line) => {
      if (!start.test(line)) return false;
      if (!isOnce(lines, line)) return false;
      if (!isOnce(newLines, line)) return false;
      const codeBefore = getCodeBefore(lines, line);
      if (codeBefore == null) return false;
      return codeBefore === getCodeBefore(newLines, line);
    });
    if (!line) return [];
    const isCss = id.endsWith(".css");
    const code = isCss
      ? ".mine {\n  color: red;\n}"
      : 'export const mine = "an edit of the person";';
    const edit: Edit = { id, line, text: `${code}\n\n${line}` };
    return { edit, isCss, isChanged };
  });
  const codeEdits = edits.filter(({ isCss, isChanged }) => !isCss && isChanged);
  const cssEdits = edits.filter(({ isCss }) => isCss);
  return [...codeEdits.slice(0, 4), ...cssEdits.slice(0, 1)].map(
    ({ edit }) => edit,
  );
}

/**
 * Edits a line of code that the second version changes too. The imports of the
 * file are the same in both versions, because a conflict in them needs a second
 * edit of the person before the file works again.
 */
export function getConflictEdit(): Edit {
  for (const { id, lines, newLines } of getDialogFiles()) {
    // A line in a comment of a CSS file can look like code.
    if (id.endsWith(".css")) continue;
    if (getImports(lines).join() !== getImports(newLines).join()) continue;
    const line = lines.find(
      (line) =>
        // Not a line of a comment.
        /^ +[^\s*/]/.test(line) &&
        isOnce(lines, line) &&
        !newLines.includes(line),
    );
    if (line) return { id, line, text: line.replace(/\S/, "/* mine */ $&") };
  }
  throw new Error(
    "The second version changes no line in a code file with the same imports",
  );
}

/** The path of one of our files in a project. */
export function getEditPath(path: string, { id }: Edit) {
  const { folders } = projectConfigSchema.parse(readJson(path, "ariakit.json"));
  const { manifest } = readVersion("first");
  return placePath({ id, manifest, folders });
}

export function applyEdits(path: string, edits: Edit[]) {
  for (const edit of edits) {
    const file = getEditPath(path, edit);
    const lines = readFile(path, file).split("\n");
    if (!lines.includes(edit.line)) {
      throw new Error(`${file} does not have the line ${edit.line}`);
    }
    lines[lines.indexOf(edit.line)] = edit.text;
    writeFile(path, file, lines.join("\n"));
  }
}
