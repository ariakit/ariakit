import { mkdirSync, symlinkSync } from "node:fs";
import { createRequire } from "node:module";
import { dirname, join } from "node:path";
import { createFolder, readAll } from "./project.ts";

const require = createRequire(import.meta.url);

/**
 * Creates a project with only these files. Each one has a text or JSON.
 * `installed` are formatters that this package has too, and the project gets a
 * link to each one.
 */
export function createFormatProject(
  files: Record<string, unknown>,
  installed: string[] = [],
) {
  const folder = createFolder();
  const { path, write } = folder;
  for (const [file, content] of Object.entries(files)) {
    write(
      file,
      typeof content === "string" ? content : JSON.stringify(content),
    );
  }
  for (const name of installed) {
    const link = join(path, "node_modules", name);
    mkdirSync(dirname(link), { recursive: true });
    const target = dirname(require.resolve(`${name}/package.json`));
    symlinkSync(target, link, "junction");
  }
  return {
    path,
    /** The texts of all files, without the ones of packages. */
    read() {
      const files = Object.entries(readAll(folder));
      return Object.fromEntries(
        files.filter(([file]) => !file.startsWith("node_modules/")),
      );
    },
    [Symbol.dispose]: () => folder[Symbol.dispose](),
  };
}
