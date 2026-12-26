// Finds the formatters of a project and runs them on a text. The text goes to
// another process, so no formatter changes a file.
import { execFile, fork } from "node:child_process";
import type { ChildProcess } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import { extname, join, relative } from "node:path";
import { getFolders, getRepositoryFolders } from "./files.ts";
import type {
  FormatAnswer,
  FormatRequest,
  WorkerName,
} from "./format-worker.ts";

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
  /** A linter loads the types of the project for it, and that takes long. */
  isSlow?: boolean;
}

export interface ProjectFormatter extends Formatter {
  /** The name for a person. All ways of one program have the same one. */
  title: string;
}

interface FormatterProgram {
  name: string;
  title: string;
  packageName: string;
  /** The name of the program in the `bin` field of the package. */
  binName: string;
  args: string[];
  /** The option for the path of the text. */
  pathOption: string;
  /** What `formatOnly` needs in addition. */
  formatOnlyArgs?: string[];
  /**
   * One process can format all texts, as `format-worker.ts` does. The others
   * are no JavaScript, so they start much faster.
   */
  hasWorker?: boolean;
}

interface LinterProgram {
  title: string;
  packageName: string;
  /** What `format-worker.ts` loads. */
  worker: WorkerName;
  /** Some rules need the types of the project. */
  hasTypes?: boolean;
}

// People who have both let Oxlint run first, because it is faster.
const linterPrograms: LinterProgram[] = [
  { title: "Oxlint", packageName: "oxlint", worker: "oxlint" },
  { title: "ESLint", packageName: "eslint", worker: "eslint", hasTypes: true },
];

// Biome is here two times, because `check` also sorts the imports and fixes
// lint errors. Nobody can see which of the two a person runs.
const programs: FormatterProgram[] = [
  {
    name: "prettier",
    title: "Prettier",
    packageName: "prettier",
    binName: "prettier",
    args: [],
    pathOption: "--stdin-filepath",
    hasWorker: true,
  },
  {
    name: "oxfmt",
    title: "Oxfmt",
    packageName: "oxfmt",
    binName: "oxfmt",
    args: [],
    pathOption: "--stdin-filepath",
  },
  {
    name: "biome format",
    title: "Biome",
    packageName: "@biomejs/biome",
    binName: "biome",
    args: ["format"],
    pathOption: "--stdin-file-path",
  },
  {
    name: "biome check",
    title: "Biome",
    packageName: "@biomejs/biome",
    binName: "biome",
    args: ["check", "--write"],
    pathOption: "--stdin-file-path",
    formatOnlyArgs: ["--linter-enabled=false"],
  },
];

/** Each run starts a process, and an update may need hundreds of them. */
const MAX_PROCESSES = 4;

/** In milliseconds. */
const DEFAULT_TIMEOUT = 30_000;

/** After so many processes without an answer, a program is broken. */
const MAX_ENDS = 3;

/** How long a process waits for the next text, in milliseconds. */
const IDLE_TIME = 1_000;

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

/** The closest folder with a package that somebody installed. */
function findPackage(dir: string, packageName: string) {
  for (const parent of getFolders(dir)) {
    const packageDir = join(parent, "node_modules", packageName);
    if (existsSync(join(packageDir, "package.json"))) return packageDir;
  }
  return;
}

/** The program is a file that Node.js can run, without a shell. */
function findProgram(dir: string, { packageName, binName }: FormatterProgram) {
  for (const parent of getFolders(dir)) {
    const packageDir = join(parent, "node_modules", packageName);
    const bin = readPackageJson(packageDir)?.bin;
    const file = isRecord(bin) ? bin[binName] : bin;
    if (typeof file !== "string") continue;
    const path = join(packageDir, file);
    if (existsSync(path)) return { path, packageDir };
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

interface CreateWorkerParams {
  name: WorkerName;
  packageDir: string;
  cwd: string;
  timeout: number;
  signal?: AbortSignal;
}

/**
 * Returns a function that formats one text after the other in one process. It
 * starts with the first text, and stops after the last one.
 */
function createWorker({
  name,
  packageDir,
  cwd,
  timeout,
  signal,
}: CreateWorkerParams) {
  const limit = createLimit(1);
  let worker: ChildProcess | undefined;
  let idleTimer: NodeJS.Timeout | undefined;
  let isStuck = false;
  /** How many processes ended one after the other, without an answer. */
  let endCount = 0;
  let lastId = 0;

  const stop = (child: ChildProcess) => {
    child.kill("SIGKILL");
    // The next text can have another process already.
    if (worker === child) {
      worker = undefined;
    }
  };

  const start = () => {
    // The built program has the same two files, but in JavaScript.
    const file = `format-worker${extname(import.meta.filename)}`;
    const child = fork(join(import.meta.dirname, file), [name, packageDir], {
      cwd,
      execArgv: [],
      // A plugin can print something.
      stdio: ["ignore", "ignore", "ignore", "ipc"],
      windowsHide: true,
    });
    child.on("exit", () => stop(child));
    child.on("error", () => stop(child));
    // It must not keep the program open. While it has a text, the timer below
    // does that.
    child.unref();
    child.channel?.unref();
    return child;
  };

  const format = (request: Omit<FormatRequest, "id">) => {
    return new Promise<string | undefined>((resolve, reject) => {
      signal?.throwIfAborted();
      // It would take the whole time again for each of the next texts.
      if (isStuck) return resolve(undefined);
      clearTimeout(idleTimer);
      worker ??= start();
      const child = worker;
      const end = () => {
        clearTimeout(timer);
        signal?.removeEventListener("abort", onAbort);
        child.off("message", onMessage);
        child.off("exit", onEnd);
        child.off("error", onEnd);
        idleTimer = setTimeout(stop, IDLE_TIME, child).unref();
      };
      const id = ++lastId;
      const onMessage = (answer?: Partial<FormatAnswer> | null) => {
        // A plugin can send something too, and so does `node --watch`.
        if (answer?.id !== id) return;
        endCount = 0;
        end();
        resolve(answer.text);
      };
      const onEnd = () => {
        // One text can end the process, but a program that always ends is
        // broken, and each start takes time.
        endCount++;
        if (endCount === MAX_ENDS) {
          isStuck = true;
        }
        end();
        stop(child);
        resolve(undefined);
      };
      const onAbort = () => {
        end();
        stop(child);
        reject(signal?.reason);
      };
      const timer = setTimeout(() => {
        isStuck = true;
        onEnd();
      }, timeout);
      signal?.addEventListener("abort", onAbort);
      child.on("message", onMessage);
      child.on("exit", onEnd);
      child.on("error", onEnd);
      // The callback gets an error of a process that just ended.
      child.send({ ...request, id }, (error) => {
        if (error) onEnd();
      });
    });
  };
  return (request: Omit<FormatRequest, "id">) => limit(() => format(request));
}

export interface FindFormattersOptions {
  /** How long one run can take, in milliseconds. */
  timeout?: number;
  /** When it aborts, each format rejects with its reason. */
  signal?: AbortSignal;
  /**
   * Gets a text for the person at the start of each run, such as "Formatting
   * the files with Prettier.", and returns what to call at its end.
   */
  onFormat?: (message: string) => () => void;
}

/** Runs a program only once for each text, and tells when it runs. */
function createFormatText(
  run: FormatText,
  message: string,
  onFormat: FindFormattersOptions["onFormat"],
): FormatText {
  const results = new Map<string, ReturnType<FormatText>>();
  const format: FormatText = async (path, text) => {
    const end = onFormat?.(message);
    try {
      // A formatter that fails can print nothing.
      return (await run(path, text)) || undefined;
    } finally {
      end?.();
    }
  };
  return (path, text) => {
    const key = `${path}\n${text}`;
    const result = results.get(key) ?? format(path, text);
    results.set(key, result);
    return result;
  };
}

/**
 * Prettier needs two runs for some stylesheets: its check fails for the text
 * that the first one returns.
 */
function formatTwice(format: FormatText): FormatText {
  return async (path, text) => {
    const result = await format(path, text);
    if (result == null) return;
    return (await format(path, result)) ?? result;
  };
}

/**
 * The formatters that the closest `package.json` with one names, also when they
 * are not installed.
 */
export function findFormatterTitles(project: string) {
  for (const dir of getRepositoryFolders(project)) {
    const found = programs.filter(({ packageName }) =>
      hasDependency(dir, packageName),
    );
    if (!found.length) continue;
    return [...new Set(found.map(({ title }) => title))];
  }
  return [];
}

/**
 * Finds the formatters that the `package.json` of the project names, or the one
 * of a folder around it in the same repository, such as the root of a monorepo.
 * A formatter that is only installed does not count, because it can be there
 * for another package.
 */
export function findFormatters(
  project: string,
  { timeout = DEFAULT_TIMEOUT, signal, onFormat }: FindFormattersOptions = {},
) {
  const limit = createLimit(MAX_PROCESSES);
  const dirs = getRepositoryFolders(project);
  return programs.flatMap((program): ProjectFormatter[] => {
    // People run a formatter where they installed it, and some options are only
    // read from there, such as `.prettierignore`.
    const cwd = dirs.find((dir) => hasDependency(dir, program.packageName));
    if (!cwd) return [];
    const found = findProgram(cwd, program);
    if (!found) return [];
    const { name, title, args, pathOption, formatOnlyArgs } = program;
    const message = `Formatting the files with ${title}.`;
    // The project can be a link, but the folders are not.
    const [folder = project] = dirs;
    if (program.hasWorker) {
      const { packageDir } = found;
      const worker = createWorker({
        name: "prettier",
        packageDir,
        cwd,
        timeout,
        signal,
      });
      const format = createFormatText(
        (path, text) => worker({ path: join(folder, path), text }),
        message,
        onFormat,
      );
      return [
        { name, title, format: formatTwice(format) },
        // A person can run it only once, and then edit the file.
        { name: `${name} once`, title, format },
      ];
    }
    const createFormat = (args: string[]) => {
      const format: FormatText = (path, text) => {
        const filePath = relative(cwd, join(folder, path));
        return limit(() =>
          run({
            file: found.path,
            args: [...args, `${pathOption}=${filePath}`],
            cwd,
            input: text,
            timeout,
            signal,
          }),
        );
      };
      return createFormatText(format, message, onFormat);
    };
    const formatter: ProjectFormatter = {
      name,
      title,
      format: createFormat(args),
    };
    if (formatOnlyArgs) {
      formatter.formatOnly = createFormat([...args, ...formatOnlyArgs]);
    }
    return [formatter];
  });
}

export interface Linter {
  title: string;
  /** Works for each file. */
  fix: FormatText;
  /**
   * Also runs the rules that need the types of the project. It works only for a
   * file that is on the disk. The same as `fix` when the linter has no types.
   */
  fixWithTypes: FormatText;
}

/** Finds the linters that the project names and that are installed. */
export function findLinters(
  project: string,
  { timeout = DEFAULT_TIMEOUT, signal, onFormat }: FindFormattersOptions = {},
) {
  const dirs = getRepositoryFolders(project);
  const [folder = project] = dirs;
  return linterPrograms.flatMap((program): Linter[] => {
    const { title, packageName, worker: name, hasTypes } = program;
    const cwd = dirs.find((dir) => hasDependency(dir, packageName));
    if (!cwd) return [];
    const packageDir = findPackage(cwd, packageName);
    if (!packageDir) return [];
    const worker = createWorker({ name, packageDir, cwd, timeout, signal });
    const message = `Fixing the files with ${title}.`;
    const createFix = (hasTypes: boolean) => {
      const fix: FormatText = (path, text) =>
        worker({ path: join(folder, path), text, hasTypes });
      return createFormatText(fix, message, onFormat);
    };
    const fix = createFix(false);
    return [{ title, fix, fixWithTypes: hasTypes ? createFix(true) : fix }];
  });
}
