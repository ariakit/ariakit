import {
  cpSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  realpathSync,
  renameSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fixturesPath } from "./fixtures.ts";

export type TestProjectName =
  | "astro"
  | "next"
  | "next-src"
  | "react-router"
  | "tanstack-start"
  | "vite";

export interface TestFolder extends Disposable {
  /** Absolute, and with a space in it. */
  readonly path: string;
  read: (path: string) => string;
  write: (path: string, text: string) => void;
}

/** Creates an empty folder that goes away at the end of the test. */
export function createFolder(): TestFolder {
  const folder = mkdtempSync(join(tmpdir(), "ariakit test "));
  // On macOS, the temporary folder is behind a link.
  const path = realpathSync(folder);
  return {
    path,
    read: (file) => readFileSync(join(path, file), "utf8"),
    write(file, text) {
      mkdirSync(dirname(join(path, file)), { recursive: true });
      writeFileSync(join(path, file), text);
    },
    [Symbol.dispose]() {
      rmSync(path, { recursive: true, force: true });
    },
  };
}

/** Copies a new project of `fixtures/projects`, without its packages. */
export function createProject(name: TestProjectName) {
  const folder = createFolder();
  const source = name === "next-src" ? "next" : name;
  cpSync(join(fixturesPath, "projects", source), folder.path, {
    recursive: true,
  });
  if (name === "next-src") {
    // What the template does when a person says yes to a `src` folder.
    mkdirSync(join(folder.path, "src"));
    renameSync(join(folder.path, "app"), join(folder.path, "src/app"));
    const tsconfig = folder.read("tsconfig.json");
    folder.write("tsconfig.json", tsconfig.replace('"./*"', '"./src/*"'));
  }
  return folder;
}

/** Installs a package without npm: only what the program reads of it. */
export function installPackage(
  folder: TestFolder,
  name: string,
  version: string,
) {
  const text = JSON.stringify({ name, version });
  folder.write(`node_modules/${name}/package.json`, text);
}
