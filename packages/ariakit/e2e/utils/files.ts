import {
  chmodSync,
  existsSync,
  mkdirSync,
  readFileSync,
  readdirSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { dirname, join, relative } from "node:path";

const outputs = ["node_modules", "dist", ".next"];

/** The paths of all files, also of the ones that start with a dot. */
function getFiles(path: string): string[] {
  return readdirSync(path, { withFileTypes: true }).flatMap((entry) => {
    if (outputs.includes(entry.name)) return [];
    const entryPath = join(path, entry.name);
    if (entry.isDirectory()) return getFiles(entryPath);
    return entry.isFile() ? [entryPath] : [];
  });
}

/**
 * Reads all files of a folder that a person has in Git, so that a test can
 * compare the whole folder before and after a command.
 */
export function readFolder(path: string): Record<string, string> {
  const files = getFiles(path).sort();
  return Object.fromEntries(
    files.map((file) => [relative(path, file), readFileSync(file, "utf8")]),
  );
}

/** Gives a folder the files that `readFolder` returned. */
export function restoreFolder(path: string, files: Record<string, string>) {
  const currentFiles = readFolder(path);
  for (const file of Object.keys(currentFiles)) {
    if (!Object.hasOwn(files, file)) rmSync(join(path, file));
  }
  for (const [file, text] of Object.entries(files)) {
    if (currentFiles[file] !== text) writeFile(path, file, text);
  }
}

/** Takes away the permission to write a file, or to replace it. */
export function closeFile(path: string, file: string) {
  const filePath = join(path, file);
  const folderPath = dirname(filePath);
  mkdirSync(folderPath, { recursive: true });
  const setMode = (isOpen: boolean) => {
    if (existsSync(filePath)) chmodSync(filePath, isOpen ? 0o644 : 0o444);
    chmodSync(folderPath, isOpen ? 0o755 : 0o555);
  };
  setMode(false);
  return {
    [Symbol.dispose]: () => setMode(true),
  };
}

export function readFile(path: string, file: string) {
  return readFileSync(join(path, file), "utf8");
}

export function writeFile(path: string, file: string, text: string) {
  const filePath = join(path, file);
  mkdirSync(dirname(filePath), { recursive: true });
  writeFileSync(filePath, text);
}

export function readJson(path: string, file: string): unknown {
  return JSON.parse(readFile(path, file));
}

export function writeJson(path: string, file: string, data: unknown) {
  writeFile(path, file, `${JSON.stringify(data, null, 2)}\n`);
}
