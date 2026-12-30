import { createProjectComposer } from "../../src/place-composed.ts";
import type { VersionName } from "./context.ts";
import { readFile, writeFile } from "./files.ts";
import { readVersion } from "./versions.ts";

/** The components of a project with edits. They share some code. */
export const editedNames = ["ui/dialog", "ui/tabs"];

/** Replaces one line of one of our files. */
export interface Edit {
  path: string;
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

/** Our files in a project of Vite with these components, by their paths. */
async function composeFiles(version: VersionName) {
  const folder = "src/components/ui";
  const composer = createProjectComposer({
    ...readVersion(version),
    settings: {
      folders: {
        examples: "src/components",
        components: folder,
        styles: folder,
      },
      endings: "keep",
      useClient: false,
    },
    packages: [],
  });
  const names = editedNames.map((name) => name.replace("ui/", ""));
  const components = composer.add({ components: [], names });
  return (await composer.compose({ components })).texts;
}

/** Our files, with their lines in both versions. */
async function getFiles() {
  const [first, second] = await Promise.all([
    composeFiles("first"),
    composeFiles("second"),
  ]);
  return Object.entries(first).flatMap(([path, text]) => {
    const newText = second[path];
    if (newText == null) return [];
    const [lines, newLines] = [text.split("\n"), newText.split("\n")];
    return { path, lines, newLines, isChanged: text !== newText };
  });
}

/**
 * Makes one edit in each of five files. Four of them are different in the
 * second version, and one is a CSS file. The new code goes to a place with the
 * same code before it in both versions, so an update must keep it.
 */
export async function getSafeEdits() {
  const start = /^(?:export|function|const|\/\*|@)/;
  const edits = (await getFiles()).flatMap((file) => {
    const { path, lines, newLines, isChanged } = file;
    const line = lines.find((line) => {
      if (!start.test(line)) return false;
      if (!isOnce(lines, line)) return false;
      if (!isOnce(newLines, line)) return false;
      const codeBefore = getCodeBefore(lines, line);
      if (codeBefore == null) return false;
      return codeBefore === getCodeBefore(newLines, line);
    });
    if (!line) return [];
    const isCss = path.endsWith(".css");
    const code = isCss
      ? ".mine {\n  color: red;\n}"
      : 'export const mine = "an edit of the person";';
    const edit: Edit = { path, line, text: `${code}\n\n${line}` };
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
export async function getConflictEdit(): Promise<Edit> {
  for (const { path, lines, newLines } of await getFiles()) {
    // A line in a comment of a CSS file can look like code.
    if (path.endsWith(".css")) continue;
    if (getImports(lines).join() !== getImports(newLines).join()) continue;
    const line = lines.find(
      (line) =>
        // Not a line of a comment.
        /^ +[^\s*/]/.test(line) &&
        isOnce(lines, line) &&
        !newLines.includes(line),
    );
    if (line) return { path, line, text: line.replace(/\S/, "/* mine */ $&") };
  }
  throw new Error(
    "The second version changes no line in a code file with the same imports",
  );
}

export function applyEdits(path: string, edits: Edit[]) {
  for (const edit of edits) {
    const file = edit.path;
    const lines = readFile(path, file).split("\n");
    if (!lines.includes(edit.line)) {
      throw new Error(`${file} does not have the line ${edit.line}`);
    }
    lines[lines.indexOf(edit.line)] = edit.text;
    writeFile(path, file, lines.join("\n"));
  }
}
