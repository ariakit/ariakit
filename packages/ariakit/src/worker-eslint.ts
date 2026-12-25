import type { FormatRequestText } from "./format-worker.ts";

interface ParserOptions {
  /** Both load the types of the project. */
  projectService?: unknown;
  project?: unknown;
}

interface Config {
  languageOptions?: { parserOptions?: ParserOptions };
  /** In the old form of the options, `.eslintrc`. */
  parserOptions?: ParserOptions;
}

interface Eslint {
  /** Returns nothing for a file that the options ignore. */
  lintText: (
    text: string,
    options: { filePath: string; warnIgnored: boolean },
  ) => Promise<Array<{ output?: string; fatalErrorCount: number }>>;
  calculateConfigForFile: (path: string) => Promise<Config | undefined>;
}

interface EslintClass {
  new (options: object): Eslint;
  configType?: "flat" | "eslintrc";
}

/** The parts of the package that `format-worker.ts` uses. */
interface EslintPackage {
  ESLint: EslintClass;
  /** Finds the class for the form of the options, as the command does. */
  loadESLint?: () => Promise<EslintClass>;
}

/** The name of the rule that threw this error, at its start or later. */
function getBrokenRule(error: unknown) {
  if (!(error instanceof Error)) return;
  const [, atStart, later] =
    /loading rule '([^']+)'|^Rule: "([^"]+)"/m.exec(error.message) ?? [];
  return atStart ?? later;
}

/** Does the same as the command `eslint --fix`. */
export async function loadEslint(
  packagePath: string,
  require: NodeJS.Require,
): Promise<FormatRequestText> {
  const eslintPackage: EslintPackage = require(packagePath);
  const ESLint = (await eslintPackage.loadESLint?.()) ?? eslintPackage.ESLint;
  const isFlat = ESLint.configType === "flat";
  const options = { cwd: process.cwd(), fix: true };
  const eslint = new ESLint(options);
  const results = new Map<Eslint, Map<string, Promise<string | undefined>>>();

  const fix = (linter: Eslint, path: string, text: string) => {
    const run = async () => {
      // With the old form of the options, it would read a stylesheet as a
      // script, and fail. The command does not look at these files.
      if (!isFlat && !/\.[cm]?[jt]sx?$/.test(path)) return text;
      const [result] = await linter.lintText(text, {
        filePath: path,
        warnIgnored: false,
      });
      if (!result) return text;
      if (result.fatalErrorCount) return;
      return result.output ?? text;
    };
    const linterResults = results.get(linter) ?? new Map();
    results.set(linter, linterResults);
    const key = `${path}\n${text}`;
    const result = linterResults.get(key) ?? run();
    linterResults.set(key, result);
    return result;
  };

  const brokenRules = new Set<string>();
  const linters = new Map<string, Eslint>();
  const getWithoutTypes = async (path: string) => {
    const config = await eslint.calculateConfigForFile(path);
    const parserOptions =
      config?.languageOptions?.parserOptions ?? config?.parserOptions;
    const hasTypes =
      !!parserOptions?.projectService || !!parserOptions?.project;
    // Then both ways are the same one.
    if (!hasTypes && !brokenRules.size) return eslint;
    const key = `${hasTypes} ${brokenRules.size}`;
    const noTypes = { parserOptions: { projectService: false, project: null } };
    const linter =
      linters.get(key) ??
      new ESLint({
        ...options,
        overrideConfig: {
          ...(hasTypes && (isFlat ? { languageOptions: noTypes } : noTypes)),
          rules: Object.fromEntries([...brokenRules].map((rule) => [rule, 0])),
        },
      });
    linters.set(key, linter);
    return linter;
  };

  /**
   * The types fail for a file that is not on the disk yet. Without them, some
   * rules throw, and then no other rule runs. Not each of these rules says that
   * it needs types, so the only way to find them is to run them.
   */
  const fixWithoutTypes = async (
    path: string,
    text: string,
  ): Promise<string | undefined> => {
    const linter = await getWithoutTypes(path);
    try {
      return await fix(linter, path, text);
    } catch (error) {
      const rule = getBrokenRule(error);
      if (!rule || brokenRules.has(rule)) throw error;
      brokenRules.add(rule);
      return fixWithoutTypes(path, text);
    }
  };

  return ({ path, text, hasTypes }) =>
    hasTypes ? fix(eslint, path, text) : fixWithoutTypes(path, text);
}
