import { chmodSync } from "node:fs";
import { delimiter, join } from "node:path";
import { vi } from "vitest";
import { createFolder } from "./project.ts";

/**
 * Lets the program find our own package manager with this name, because a test
 * needs no network. `code` runs in the folder of the project, and `log(value)`
 * keeps a value for the test.
 */
export function createPackageManager(name: string, code = "") {
  const folder = createFolder();
  const script = join(folder.path, "script.mjs");
  folder.write(
    "script.mjs",
    `import { appendFileSync, existsSync, writeFileSync } from "node:fs";
const args = process.argv.slice(2);
const log = (value) => {
  appendFileSync(${JSON.stringify(join(folder.path, "log"))}, JSON.stringify(value) + "\\n");
};
log(args);
${code}
`,
  );
  folder.write("log", "");
  folder.write(
    name,
    `#!/bin/sh\nexec "${process.execPath}" "${script}" "$@"\n`,
  );
  chmodSync(join(folder.path, name), 0o755);
  folder.write(`${name}.cmd`, `@"${process.execPath}" "${script}" %*\r\n`);
  vi.stubEnv("PATH", `${folder.path}${delimiter}${process.env.PATH}`);
  return {
    /** The arguments of each call, and what the code kept. */
    getLog: (): unknown[] =>
      folder
        .read("log")
        .split("\n")
        .filter(Boolean)
        .map((line) => JSON.parse(line)),
    [Symbol.dispose]() {
      folder[Symbol.dispose]();
    },
  };
}
