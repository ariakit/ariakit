// Finds the formatters of a project and runs them on a text. The text goes
// through standard input, so no formatter changes a file.
import { execFile } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import { join, relative } from "node:path";
import { getFolders, getRepositoryFolders } from "./files.ts";

/**
 * Returns the text as the formatter saves it at this path, which starts at the
 * project folder. Undefined when the formatter fails or prints nothing.
 */
export type FormatText = (
  path: string,
  text: string,
) => Promise<string | undefined>;

export interface Formatter {
  name: string;
  format: FormatText;
  /**
   * For the code of a person, when `format` does more than to format. Biome can
   * also fix lint errors, and a fix can remove an edit.
   */
  formatOnly?: FormatText;
}

interface FormatterProgram {
  name: string;
  packageName: string;
  /** The name of the program in the `bin` field of the package. */
  binName: string;
  args: string[];
  /** The option for the path of the text. */
  pathOption: string;
  /** What `formatOnly` needs in addition. */
  formatOnlyArgs?: string[];
}

// Biome is here two times, because `check` also sorts the imports and fixes
// lint errors. Nobody can see which of the two a person runs.
const programs: FormatterProgram[] = [
  {
    name: "prettier",
    packageName: "prettier",
    binName: "prettier",
    args: [],
    pathOption: "--stdin-filepath",
  },
  {
    name: "oxfmt",
    packageName: "oxfmt",
    binName: "oxfmt",
    args: [],
    pathOption: "--stdin-filepath",
  },
  {
    name: "biome format",
    packageName: "@biomejs/biome",
    binName: "biome",
    args: ["format"],
    pathOption: "--stdin-file-path",
  },
  {
    name: "biome check",
    packageName: "@biomejs/biome",
    binName: "biome",
    args: ["check", "--write"],
    pathOption: "--stdin-file-path",
    formatOnlyArgs: ["--linter-enabled=false"],
  },
];

/** Each run starts a process, and an update can need hundreds of them. */
const MAX_PROCESSES = 4;

/** In milliseconds. */
const DEFAULT_TIMEOUT = 30_000;

const MAX_OUTPUT = 64 * 1024 * 1024;

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

/** Returns nothing for a file that is missing or broken. */
function readPackageJson(dir: string) {
  try {
    const text = readFileSync(join(dir, "package.json"), "utf8");
    // An editor on Windows can write a byte order mark.
    const value: unknown = JSON.parse(text.replace(/^\uFEFF/, ""));
    return isRecord(value) ? value : undefined;
  } catch {
    return;
  }
}

function hasDependency(dir: string, name: string) {
  const packageJson = readPackageJson(dir);
  return ["dependencies", "devDependencies"].some((field) => {
    const dependencies = packageJson?.[field];
    return isRecord(dependencies) && Object.hasOwn(dependencies, name);
  });
}

/** The path of a program that Node.js can run, without a shell. */
function findProgram(dir: string, { packageName, binName }: FormatterProgram) {
  for (const parent of getFolders(dir)) {
    const packageDir = join(parent, "node_modules", packageName);
    const bin = readPackageJson(packageDir)?.bin;
    const file = isRecord(bin) ? bin[binName] : bin;
    if (typeof file !== "string") continue;
    const path = join(packageDir, file);
    if (existsSync(path)) return path;
  }
  return;
}

interface RunParams {
  file: string;
  args: string[];
  cwd: string;
  input: string;
  timeout: number;
  signal?: AbortSignal;
}

/**
 * Returns the output, or undefined when the program fails. Rejects when the
 * signal aborts, and then the program stops.
 */
function run({ file, args, cwd, input, timeout, signal }: RunParams) {
  return new Promise<string | undefined>((resolve, reject) => {
    // Many texts can still wait, and none of them needs a process then.
    signal?.throwIfAborted();
    const child = execFile(
      process.execPath,
      [file, ...args],
      {
        cwd,
        timeout,
        signal,
        // A program can ignore the default signal.
        killSignal: "SIGKILL",
        maxBuffer: MAX_OUTPUT,
        windowsHide: true,
      },
      (error, stdout) => {
        if (signal?.aborted) return reject(signal.reason);
        resolve(error ? undefined : stdout);
      },
    );
    // A program that ends before it reads the text closes the pipe. The
    // callback above has the result then.
    child.stdin?.on("error", () => {});
    child.stdin?.end(input);
  });
}

/** Lets only some of the tasks run at the same time. */
function createLimit(max: number) {
  const waiting: Array<() => void> = [];
  let running = 0;
  return async <T>(task: () => Promise<T>) => {
    if (running >= max) {
      await new Promise<void>((resolve) => waiting.push(resolve));
    } else {
      running++;
    }
    try {
      return await task();
    } finally {
      // The next task takes the place of this one.
      const next = waiting.shift();
      if (next) {
        next();
      } else {
        running--;
      }
    }
  };
}

export interface FindFormattersOptions {
  /** How long one run can take, in milliseconds. */
  timeout?: number;
  /** When it aborts, each format rejects with its reason. */
  signal?: AbortSignal;
}

/**
 * Finds the formatters that the `package.json` of the project names, or the one
 * of a folder around it in the same repository, such as the root of a monorepo.
 * A formatter that is only installed does not count, because it can be there
 * for another package.
 */
export function findFormatters(
  project: string,
  { timeout = DEFAULT_TIMEOUT, signal }: FindFormattersOptions = {},
) {
  const limit = createLimit(MAX_PROCESSES);
  const dirs = getRepositoryFolders(project);
  return programs.flatMap((program): Formatter[] => {
    // People run a formatter where they installed it, and some options are only
    // read from there, such as `.prettierignore`.
    const cwd = dirs.find((dir) => hasDependency(dir, program.packageName));
    if (!cwd) return [];
    const file = findProgram(cwd, program);
    if (!file) return [];
    const { name, args, pathOption, formatOnlyArgs } = program;
    const createFormat =
      (args: string[]): FormatText =>
      async (path, text) => {
        // The project can be a link, but the folders are not.
        const [folder = project] = dirs;
        const filePath = relative(cwd, join(folder, path));
        const output = await limit(() =>
          run({
            file,
            args: [...args, `${pathOption}=${filePath}`],
            cwd,
            input: text,
            timeout,
            signal,
          }),
        );
        return output || undefined;
      };
    const formatter: Formatter = { name, format: createFormat(args) };
    if (formatOnlyArgs) {
      formatter.formatOnly = createFormat([...args, ...formatOnlyArgs]);
    }
    return [formatter];
  });
}
