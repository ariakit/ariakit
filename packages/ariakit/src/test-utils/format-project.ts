import { globSync, mkdirSync, symlinkSync } from "node:fs";
import { createRequire } from "node:module";
import { dirname, join, relative } from "node:path";
import { createFolder } from "./project.ts";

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
  const { path, read, write } = folder;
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
    /** Reads all files, but not the ones of packages. */
    read: () =>
      Object.fromEntries(
        globSync("**/*", {
          cwd: path,
          withFileTypes: true,
          exclude: (entry) => entry.name === "node_modules",
        })
          .filter((entry) => entry.isFile())
          .map((entry) => relative(path, join(entry.parentPath, entry.name)))
          .sort()
          .map((file) => [file, read(file)]),
      ),
    [Symbol.dispose]: () => folder[Symbol.dispose](),
  };
}
