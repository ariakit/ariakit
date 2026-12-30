import { mkdirSync, symlinkSync } from "node:fs";
import { createRequire } from "node:module";
import { dirname, join } from "node:path";
import { createFolder, readAll } from "./project.ts";

const require = createRequire(import.meta.url);

/** Links a formatter that this package has too, as if it is installed. */
export function linkFormatter(project: string, name: string) {
  const link = join(project, "node_modules", name);
  mkdirSync(dirname(link), { recursive: true });
  const target = dirname(require.resolve(`${name}/package.json`));
  symlinkSync(target, link, "junction");
}

/**
 * The files of a package that takes the place of Prettier in a project. `format`
 * is the code of a function that gets the text and the options.
 */
export function getFakePrettier(format: string) {
  const code = `
    exports.version = "3.0.0";
    exports.getFileInfo = async () => ({ ignored: false });
    exports.resolveConfig = async () => null;
    exports.format = ${format};
  `;
  return {
    "node_modules/prettier/package.json": JSON.stringify({ bin: "./index.js" }),
    "node_modules/prettier/index.js": code,
  };
}

/**
 * The files of a package that takes the place of ESLint in a project. `fix` is
 * the code of a function that gets the text, and an object with the path and
 * with `hasTypes`, which is true when the rules that need types run too.
 */
export function getFakeEslint(fix: string) {
  const code = `
    const fix = ${fix};
    exports.ESLint = class {
      static configType = "flat";
      constructor({ overrideConfig }) {
        this.hasTypes = !overrideConfig;
      }
      async calculateConfigForFile() {
        return { languageOptions: { parserOptions: { projectService: true } } };
      }
      async lintText(text, { filePath }) {
        const { hasTypes } = this;
        const output = await fix(text, { path: filePath, hasTypes });
        return [{ output, fatalErrorCount: 0 }];
      }
    };
  `;
  return {
    "node_modules/eslint/package.json": JSON.stringify({ main: "./index.js" }),
    "node_modules/eslint/index.js": code,
  };
}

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
    linkFormatter(path, name);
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
