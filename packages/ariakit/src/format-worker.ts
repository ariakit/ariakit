// Formats texts with a package of the project. Each start of such a package is
// slow, so this process stays and gets one text after the other. It is a
// process of its own because the package and its plugins can do anything, such
// as never end. `format.ts` starts it.
import { createRequire } from "node:module";

export interface FormatRequest {
  /** The answer has the same one. */
  id: number;
  /** Absolute. */
  path: string;
  text: string;
}

export interface FormatAnswer {
  id: number;
  /** Undefined when the package cannot format the text. */
  text?: string;
}

type Format = (request: FormatRequest) => Promise<string>;

/** The parts of the package that this process uses. */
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
function createPrettierFormat(prettier: Prettier): Format {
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

/** Undefined when the package is broken, and then no text gets a format. */
function loadFormat(packagePath: string) {
  try {
    const prettier: Prettier = createRequire(import.meta.url)(packagePath);
    return createPrettierFormat(prettier);
  } catch {
    return;
  }
}

const [, , packagePath = ""] = process.argv;
const format = loadFormat(packagePath);

process.on("message", async (request: FormatRequest) => {
  const answer: FormatAnswer = { id: request.id };
  try {
    answer.text = await format?.(request);
  } catch {
    // Such as a text that it cannot read.
  }
  process.send?.(answer);
});

// The program ended, and nobody waits for the rest.
process.on("disconnect", () => process.exit());
