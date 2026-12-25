import type { FormatRequestText } from "./format-worker.ts";

/** The parts of the package that `format-worker.ts` uses. */
interface Prettier {
  version: string;
  getFileInfo: (
    path: string,
    options: { ignorePath: string; resolveConfig: boolean },
  ) => Promise<{ ignored: boolean }>;
  resolveConfig: (
    path: string,
    options: { editorconfig: boolean },
  ) => Promise<object | null>;
  format: (
    text: string,
    options: { filepath: string },
  ) => string | Promise<string>;
}

/** Does the same as the command `prettier --stdin-filepath`. */
export function loadPrettier(
  packagePath: string,
  require: NodeJS.Require,
): FormatRequestText {
  const prettier: Prettier = require(packagePath);
  const isOld = Number.parseInt(prettier.version, 10) < 3;
  const ignorePaths = isOld
    ? [".prettierignore"]
    : [".gitignore", ".prettierignore"];
  return async ({ path, text }) => {
    for (const ignorePath of ignorePaths) {
      const options = { ignorePath, resolveConfig: false };
      const { ignored } = await prettier.getFileInfo(path, options);
      if (ignored) return text;
    }
    const config = await prettier.resolveConfig(path, { editorconfig: true });
    return prettier.format(text, { ...config, filepath: path });
  };
}
