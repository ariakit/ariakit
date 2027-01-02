// Test file names follow `[<topic>.][<framework>.]<engines>.<runner>.ts`. The
// runner selects the tool, the engines select the browser projects, and a
// framework limits a Vitest preview test to that framework. For example,
// `layout.chrome-firefox.test.ts` and `js-disabled.chrome.e2e.ts`.

export const frameworks = ["react", "solid"] as const;
export const desktopEngines = ["chrome", "firefox", "safari"] as const;
export const mobileEngines = ["ios", "android"] as const;
export const runners = ["test", "e2e", "perf"] as const;

export type Framework = (typeof frameworks)[number];
export type Engine =
  | (typeof desktopEngines)[number]
  | (typeof mobileEngines)[number];
export type Runner = (typeof runners)[number];

/** The engines that each runner can run a test in. */
const runnerEngines: Record<Runner, readonly Engine[]> = {
  test: desktopEngines,
  e2e: [...desktopEngines, ...mobileEngines],
  perf: ["chrome"],
};

const reservedWords = new Set<string>([
  ...frameworks,
  ...desktopEngines,
  ...mobileEngines,
  ...runners,
]);

/**
 * Maps each engine name to the engines that it selects. A combination lists its
 * engines in this order. `browser` and `mobile` select every engine of their
 * group, so no combination spells out a whole group.
 */
const engineNames = new Map<string, readonly Engine[]>([
  ["browser", desktopEngines],
  ["chrome", ["chrome"]],
  ["firefox", ["firefox"]],
  ["safari", ["safari"]],
  ["chrome-firefox", ["chrome", "firefox"]],
  ["chrome-safari", ["chrome", "safari"]],
  ["firefox-safari", ["firefox", "safari"]],
  ["mobile", mobileEngines],
  ["ios", ["ios"]],
  ["android", ["android"]],
]);

function isFramework(value: string | undefined): value is Framework {
  return frameworks.some((framework) => framework === value);
}

function isRunner(value: string | undefined): value is Runner {
  return runners.some((runner) => runner === value);
}

export interface TestFileName {
  topic?: string;
  framework?: Framework;
  /** The engine name, such as `chrome`, `chrome-firefox`, or `browser`. */
  engineName: string;
  /** The engines that run the test. */
  engines: readonly Engine[];
  runner: Runner;
}

/**
 * Parses a test file name, such as `layout.browser.test.ts`. Throws an error
 * that explains the problem when the name does not follow the pattern.
 */
export function parseTestFileName(fileName: string): TestFileName {
  const match = /^(.+)\.([a-z0-9]+)\.tsx?$/.exec(fileName);
  const runner = match?.[2];
  const prefix = match?.[1];
  if (!prefix || !isRunner(runner)) {
    const endings = runners.map((item) => `.${item}.ts`).join(", ");
    throw new Error(`The name must end with one of: ${endings}`);
  }
  const parts = prefix.split(".");
  const engineName = parts.pop();
  const lastPart = parts.at(-1);
  const framework = isFramework(lastPart) ? lastPart : undefined;
  if (framework) {
    parts.pop();
  }
  const topic = parts.pop();
  if (parts.length) {
    throw new Error("The topic must not contain dots");
  }
  if (topic != null) {
    if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(topic)) {
      throw new Error(`The topic "${topic}" must be in kebab case`);
    }
    if (reservedWords.has(topic) || engineNames.has(topic)) {
      throw new Error(`The topic "${topic}" is a reserved word`);
    }
  }
  if (framework && runner !== "test") {
    throw new Error(`Only Vitest tests can select a framework`);
  }
  const engines = engineName ? engineNames.get(engineName) : undefined;
  if (!engineName || !engines) {
    const names = [...engineNames.keys()].join(", ");
    throw new Error(`The name must select engines with one of: ${names}`);
  }
  const supported = runnerEngines[runner];
  const unsupported = engines.filter((engine) => !supported.includes(engine));
  if (unsupported.length) {
    throw new Error(
      `.${runner}.ts files can't run in ${unsupported.join(", ")}`,
    );
  }
  return { topic, framework, engineName, engines, runner };
}

/** Returns the engine names that a runner can use to select an engine. */
function getNamesForEngine(engine: Engine, runner: Runner) {
  const supported = runnerEngines[runner];
  const names: string[] = [];
  for (const [name, engines] of engineNames) {
    if (!engines.includes(engine)) continue;
    if (!engines.every((item) => supported.includes(item))) continue;
    names.push(name);
  }
  return names;
}

/** Returns a glob of the given names, each with an optional prefix. */
function getNamesGlob(names: string[], suffix: string) {
  const alternatives = names.flatMap((name) => [name, `*.${name}`]);
  return `{${alternatives.join(",")}}${suffix}`;
}

/**
 * Returns the Vitest include glob, relative to a preview folder, for the tests
 * that run in an engine. The project of each framework excludes the files of
 * the other frameworks with `getVitestFrameworkExclude`.
 */
export function getVitestInclude(engine: Engine) {
  const names = getNamesForEngine(engine, "test");
  return getNamesGlob(names, ".test.{ts,tsx}");
}

/**
 * Returns the Vitest exclude glob, relative to a preview folder, for the tests
 * of every framework except the given one.
 */
export function getVitestFrameworkExclude(framework: Framework) {
  const others = frameworks.filter((item) => item !== framework);
  return getNamesGlob(others, ".*.test.{ts,tsx}");
}

/** Returns the Playwright `testMatch` for the tests that run in an engine. */
export function getPlaywrightTestMatch(engine: Engine, runner: "e2e" | "perf") {
  const names = getNamesForEngine(engine, runner).join("|");
  return new RegExp(`/(?:[^/]+\\.)?(?:${names})\\.${runner}\\.tsx?$`);
}

/** Returns the tag of the tests that the visual job of an engine runs. */
export function getVisualTag(engine: Engine) {
  return engine === "chrome" ? "@visual" : `@visual-${engine}`;
}

/**
 * Returns what is wrong with the visual tags in the title of a test, or
 * `undefined`. A wrong tag gives no error when the tests run, because no job
 * selects the test.
 */
export function getVisualTagProblem(fileName: string, title: string) {
  const tags = title.match(/@visual\S*/g);
  if (!tags) return;
  if (!tags.includes("@visual")) {
    return `"${title}" needs @visual before ${tags.join(" ")}`;
  }
  const { engines } = parseTestFileName(fileName);
  const visualTags = desktopEngines
    .filter((engine) => engines.includes(engine))
    .map(getVisualTag);
  const unknownTag = tags.find(
    (tag) => tag !== "@visual" && !visualTags.includes(tag),
  );
  if (unknownTag) {
    return `"${title}" has ${unknownTag}, but the file doesn't run there`;
  }
  if (!tags.some((tag) => visualTags.includes(tag))) {
    return `"${title}" needs one of: ${visualTags.join(", ")}`;
  }
  return;
}
