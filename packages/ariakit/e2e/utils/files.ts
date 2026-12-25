import { globSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";

const outputs = ["node_modules", "dist", ".next"];

/**
 * Reads all files of a folder that a person has in Git, so that a test can
 * compare the whole folder before and after a command.
 */
export function readFolder(path: string) {
  const entries = globSync("**/*", {
    cwd: path,
    withFileTypes: true,
    exclude: (entry) => outputs.includes(entry.name),
  });
  const files = entries
    .filter((entry) => entry.isFile())
    .map((entry) => join(entry.parentPath, entry.name).slice(path.length + 1))
    .sort();
  return Object.fromEntries(
    files.map((file) => [file, readFileSync(join(path, file), "utf8")]),
  );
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
