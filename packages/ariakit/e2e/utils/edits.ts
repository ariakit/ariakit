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
 * Makes one edit in each of five files, one of them a CSS file. Code files that
 * are different in the second version come first. The new code goes between two
 * declarations that both versions have, so an update must keep it.
 */
export function getSafeEdits() {
  const start = /^(?:export|function|const|\/\*|@)/;
  const edits = getDialogFiles().flatMap((file) => {
    const { id, lines, newLines, isChanged } = file;
    const line = lines.find((line, index) => {
      if (lines[index - 1] !== "") return false;
      if (newLines[newLines.indexOf(line) - 1] !== "") return false;
      return start.test(line) && isOnce(lines, line) && isOnce(newLines, line);
    });
    if (!line) return [];
    const isCss = id.endsWith(".css");
    const code = isCss
      ? ".mine {\n  color: red;\n}"
      : 'export const mine = "an edit of the person";';
    const edit: Edit = { id, line, text: `${code}\n\n${line}` };
    return { edit, isCss, isChanged };
  });
  const codeEdits = edits
    .filter(({ isCss }) => !isCss)
    .sort((a, b) => Number(b.isChanged) - Number(a.isChanged));
  if (!codeEdits[0]?.isChanged) {
    throw new Error("Both versions of the dialog have the same code");
  }
  const cssEdits = edits.filter(({ isCss }) => isCss);
  return [...codeEdits.slice(0, 4), ...cssEdits.slice(0, 1)].map(
    ({ edit }) => edit,
  );
}

/** Edits a line that the second version changes too. */
export function getConflictEdit(): Edit {
  for (const { id, lines, newLines } of getDialogFiles()) {
    const line = lines.find(
      (line) =>
        // Not a line of a comment, and no import, because the path in it can be
        // another one in a project.
        /^(?: +[^\s*/]|export )/.test(line) &&
        isOnce(lines, line) &&
        !newLines.includes(line),
    );
    if (line) return { id, line, text: line.replace(/\S/, "/* mine */ $&") };
  }
  throw new Error("Both versions of the dialog have the same lines");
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
