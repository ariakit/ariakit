import { execFileSync } from "node:child_process";
import { appendFileSync } from "node:fs";
import { isDeepStrictEqual } from "node:util";

export const ciWorkflowNames = [
  "main",
  "app",
  "perf",
  "plus",
  "release_preview",
  "docs",
  "og_images",
  "cli",
] as const;

export type CIWorkflowName = (typeof ciWorkflowNames)[number];

/** The slow tests. Each has a label, such as `ci: chrome`, that selects it. */
export const ciTestGroups = [
  "chrome",
  "firefox",
  "safari",
  "react-18",
  "perf",
] as const;

export type CITestGroup = (typeof ciTestGroups)[number];

export interface CIPerfPlan {
  chrome: boolean;
  node: boolean;
}

export interface CIPlan {
  version: 1;
  baseRef: string;
  files: string[];
  workflows: Record<CIWorkflowName, boolean>;
  perf: CIPerfPlan;
  /** The slow tests that the labels of the pull request leave out. */
  skippedTests: CITestGroup[];
  reasons: Record<CIWorkflowName, string[]>;
}

export interface CreateCIPlanOptions {
  baseRef?: string;
  /** Whether the pull request comes from a fork, which has no secrets. */
  isFork?: boolean;
  changedLockfileImporters?: string[];
  labels?: string[];
  packageJSONChanges?: PackageJSONChange[];
}

export interface PackageJSONChange {
  file: string;
  base: Record<string, unknown>;
  head: Record<string, unknown>;
}

export interface RunCIPlanOptions {
  base: string;
  head: string;
  baseRef: string;
  isFork: boolean;
  labels: string[];
  output: string;
}

export interface CIGateResult {
  result?: string;
}

export interface GitHubOptions {
  repository: string;
  token: string;
}

export interface FetchCILabelsOptions extends GitHubOptions {
  pullRequest: string;
}

export interface RunCIGateOptions extends GitHubOptions {
  plan?: string;
  results: string;
  runId: string;
}

type CIResults = Record<string, CIGateResult | undefined>;

interface CIGatePlan {
  version: 1;
  workflows: Record<CIWorkflowName, boolean>;
}

const dependencyAndConfigNames = new Set([
  ".npmrc",
  "bun.lock",
  "bun.lockb",
  "package-lock.json",
  "package.json",
  "pnpm-lock.yaml",
  "pnpm-workspace.yaml",
  "wrangler.json",
  "wrangler.jsonc",
  "wrangler.toml",
  "yarn.lock",
]);

const dependencyFields = [
  "dependencies",
  "devDependencies",
  "optionalDependencies",
  "peerDependencies",
] as const;

const dependencyFieldSet = new Set<string>(dependencyFields);
const runtimeDependencyFieldSet = new Set([
  "dependencies",
  "optionalDependencies",
  "peerDependencies",
]);
const publicPackageFields = new Set([...dependencyFieldSet, "version"]);

type DependencyTarget =
  | Exclude<CIWorkflowName, "main" | "perf">
  | "perf_chrome"
  | "perf_node";

const publicPackageBaseTargets = [
  "app",
  "perf_chrome",
  "plus",
  "release_preview",
  "docs",
  "cli",
] as const satisfies readonly DependencyTarget[];

// Root tools outside this reviewed map can affect any workspace, so they
// continue to fail closed to full CI.
const rootDependencyWorkflows = new Map<string, readonly DependencyTarget[]>([
  ["@changesets/apply-release-plan", ["release_preview"]],
  ["@changesets/cli", ["release_preview"]],
  ["@changesets/types", ["release_preview"]],
  ["@types/fs-extra", ["docs"]],
  ["@types/node", ["docs"]],
  ["@types/react", ["docs"]],
  ["@types/react-dom", ["docs"]],
  ["@vitest/browser-playwright", ["app"]],
  ["@vitest/coverage-v8", []],
  ["chalk", ["release_preview", "docs"]],
  ["chokidar", ["app"]],
  ["cross-env", ["app", "plus"]],
  ["cross-spawn", ["release_preview", "docs"]],
  ["fs-extra", ["release_preview", "docs"]],
  ["glob", ["app", "release_preview", "docs"]],
  ["lefthook", []],
  ["open-cli", []],
  ["oxfmt", ["docs"]],
  ["oxlint", []],
  ["oxlint-plugin-comment-reflow", []],
  ["oxlint-tailwindcss", []],
  ["oxlint-tsgolint", []],
  ["pkg-pr-new", ["release_preview"]],
  ["rimraf", ["release_preview", "docs"]],
  ["visonaut", ["app"]],
  ["vitest", ["app", "perf_node"]],
  ["vitest-fail-on-console", ["app"]],
]);

const workspaceDependencyWorkflows = new Map<
  string,
  readonly DependencyTarget[]
>([
  ["admin/package.json", []],
  ["app/package.json", ["app", "perf_chrome", "og_images", "cli"]],
  ["examples/package.json", []],
  ["guide/package.json", ["plus"]],
  ["nextjs/package.json", ["app", "perf_chrome"]],
  [
    "packages/ariakit-ui/package.json",
    ["app", "perf_chrome", "og_images", "cli"],
  ],
  ["templates/react/package.json", ["release_preview"]],
  ["website/package.json", ["plus"]],
]);

function normalizeCIPath(file: string) {
  return file.replaceAll("\\", "/").replace(/^\.\/+/, "");
}

function isMarkdown(file: string) {
  return /\.(?:md|mdx)$/i.test(file);
}

function isTestFile(file: string) {
  return (
    /(?:^|\/)__tests__\//.test(file) ||
    /(?:^|\/)__screenshots__\//.test(file) ||
    /(?:^|\/)__snapshots__\//.test(file) ||
    /\.(?:test|spec|e2e)\.[cm]?[jt]sx?$/.test(file) ||
    /\.e2e-helper\.[cm]?[jt]sx?$/.test(file)
  );
}

function isPerfTestFile(file: string) {
  return /\.perf\.[cm]?[jt]sx?$/.test(file);
}

function isNodeBenchmarkPath(file: string) {
  return (
    file === "vitest.bench.config.ts" ||
    /^packages\/[^/]+\/benchmark\//.test(file)
  );
}

function isCLIPackagePath(file: string) {
  return file.startsWith("packages/ariakit/");
}

// The app and its tests import only these files of the CLI.
function isCLIFileInApp(file: string) {
  return (
    file === "packages/ariakit/src/api-examples.ts" ||
    file === "packages/ariakit/src/place-files.ts" ||
    file === "packages/ariakit/src/protocol.ts" ||
    file.startsWith("packages/ariakit/fixtures/versions/")
  );
}

// The CLI gets its sign-in, its answers, and the files of the examples and
// components from these files. Its jobs also test the pages of the account, and
// the examples and components in new projects, with the packages that they
// install.
function isCLIServerPath(file: string) {
  if (isMarkdown(file)) return false;
  if (isTestFile(file)) return false;
  if (isPerfTestFile(file)) return false;
  return (
    // The order of the styles.
    file === "app/src/styles/base.css" ||
    file === "app/src/content.config.ts" ||
    /^app\/src\/pages\/api\/plus\/(?:access|account|logins)\.ts$/.test(file) ||
    // Each request goes through this file.
    file === "app/src/worker.ts" ||
    file.startsWith("app/migrations/") ||
    file.startsWith("app/src/docs/components/") ||
    file.startsWith("app/src/pages/api/auth/") ||
    file.startsWith("app/src/pages/api/cli/") ||
    file.startsWith("app/src/recipes/") ||
    /^app\/src\/(?:components|pages)\/(?:_plus-layout|auth-|bot-check|device|plus|sign-in)/.test(
      file,
    ) ||
    /^app\/src\/lib\/(?:auth|bot-check|checkout|cli|db-schema|email|flash|framework|fulfillment|install|license|log-error|logins|membership|nextjs|offer|path|plus|preview-config|preview-discovery|private-route|sign-in-form|source|stripe|teams|versions)[^/]*$/.test(
      file,
    ) ||
    // The examples that are pages of a Next.js app.
    /^nextjs\/app\/[^/]+\/nextjs\//.test(file) ||
    /^packages\/ariakit-(?:components|react|react-components|react-store|react-utils|store|tailwind|ui|utils)\/src\//.test(
      file,
    )
  );
}

// The folder of the Plus examples is a submodule, which is one path without its
// files.
function isPlusPath(file: string) {
  return file === "app/src/plus" || file.startsWith("app/src/plus/");
}

// Main runs these tests in Node. The tests in other folders of the app, such as
// the recipes, run in browsers.
function isAppUnitTest(file: string) {
  return /^app\/src\/(?:lib|test-utils)\/.+\.test\.tsx?$/.test(file);
}

// Only the CLI uses these commands, so a change to them needs no full CI.
function isCLIScriptPath(file: string) {
  return file.startsWith("packages/ariakit-scripts/src/cli-");
}

function isFullCIPath(file: string) {
  // Astro content collections only affect the app and its consumers.
  if (file === "app/src/content.config.ts") return false;
  if (
    file.startsWith(".github/") ||
    file.startsWith("packages/ariakit-scripts/") ||
    file.startsWith("patches/") ||
    file.startsWith("scripts/")
  ) {
    return true;
  }
  const name = file.slice(file.lastIndexOf("/") + 1);
  if (dependencyAndConfigNames.has(name)) return true;
  if (/(?:^|\.)config(?:\.|$)/.test(name)) return true;
  if (/^tsconfig(?:\.[^/]+)?\.json$/.test(name)) return true;
  if (!file.includes("/") && !isMarkdown(file)) return true;
  return false;
}

function isPackageRuntimePath(file: string) {
  if (!file.startsWith("packages/")) return false;
  if (isMarkdown(file)) return false;
  if (isTestFile(file)) return false;
  if (isPerfTestFile(file)) return false;
  if (isNodeBenchmarkPath(file)) return false;
  return true;
}

// Node benchmarks under packages/*/benchmark/ currently measure only
// @ariakit/components, @ariakit/store, and their shared @ariakit/utils.
function isNodePerfPackage(file: string) {
  return /^packages\/ariakit-(?:components|store|utils)\//.test(file);
}

function isOGImagePackage(file: string) {
  return /^packages\/ariakit-(?:tailwind|utils)\//.test(file);
}

function isPerfSandboxPath(file: string) {
  return /^app\/src\/sandbox\/(?:[^/]*perf[^/]*|ariakit-tailwind|ariakit-ui-skeleton-shimmer)\//.test(
    file,
  );
}

// Files in app/ that no Chrome @ci perf benchmark loads or exercises.
function isNonPerfAppPath(file: string) {
  if (isTestFile(file)) return true;
  if (file.startsWith("app/migrations/")) return true;
  if (file.startsWith("app/public/")) return true;
  if (file.startsWith("app/docs/")) return true;
  if (file.startsWith("app/src/docs/")) return true;
  if (file.startsWith("app/src/guides/")) return true;
  if (
    file.startsWith("app/src/tests/") &&
    !file.startsWith("app/src/tests/perfs/")
  ) {
    return true;
  }
  if (file.startsWith("app/src/sandbox/") && !isPerfSandboxPath(file)) {
    return true;
  }
  if (
    /^app\/src\/pages\/(?:api|changelog|device|og-image|plus|sign-in)\//.test(
      file,
    )
  ) {
    return true;
  }
  if (file === "app/src/pages/index.astro") return true;
  if (file === "app/src/pages/_plus-layout.astro") return true;
  if (/^app\/src\/components\/(?:plus-landing|plus-page)\//.test(file)) {
    return true;
  }
  if (file === "app/src/components/auth-emails.react.tsx") return true;
  if (file === "app/src/components/bot-check.react.tsx") return true;
  // The measured recipe pages import these modules, and the pattern below
  // matches their names.
  if (
    /^app\/src\/lib\/(?:cli|cli-version-notes|install|og-image)\.ts$/.test(file)
  ) {
    return false;
  }
  if (
    /^app\/src\/lib\/(?:auth|bot-check|checkout|cli|db-|email|flash|fulfillment|install|license|log-error|logins|membership|offer|og-image|plus-check|plus-client|plus\.server|plus\.ts|private-route|sign-in-form|stripe|teams|versions)[^/]*$/.test(
      file,
    )
  ) {
    return true;
  }
  return false;
}

function isChromePerfAppPath(file: string) {
  if (isPerfTestFile(file)) return true;
  if (!/^(?:app|nextjs)\//.test(file)) return false;
  if (isNonPerfAppPath(file)) return false;
  return true;
}

// The images show the titles and descriptions of the pages, and their examples.
// The component libraries rarely change how an example looks, so a pull request
// that changes only them waits for the run on main.
function isOGImageInputPath(file: string) {
  if (isTestFile(file)) return false;
  if (isPerfTestFile(file)) return false;
  if (file.startsWith("app/public/og-image/")) return true;
  if (file.startsWith("app/src/pages/og-image/")) return true;
  if (file === "app/src/icons/logo.react.tsx") return true;
  if (
    /^app\/src\/components\/(?:code-fence|crosshair|geist-font|plus-landing\/parts|preview-framework|preview-page)\./.test(
      file,
    )
  ) {
    return true;
  }
  if (file === "app/src/content.config.ts") return true;
  if (file.startsWith("app/src/styles/")) return true;
  if (file.startsWith("app/src/guides/")) return true;
  if (file.startsWith("app/src/docs/styles/") && isMarkdown(file)) return true;
  if (file.startsWith("app/src/docs/components/")) return true;
  if (file.startsWith("app/src/recipes/")) return true;
  if (
    /^app\/src\/lib\/(?:content|framework|gallery|install|mdx-loader|nav-icons|nextjs|object|og-image|path|paths|preview-[^/]+|recipe-categories|remark-gallery|schemas|site-pages|source|source-[^/]+|string|styles)\.ts$/.test(
      file,
    )
  ) {
    return true;
  }
  if (
    isPackageRuntimePath(file) &&
    (/^packages\/ariakit-tailwind\/src\//.test(file) ||
      /^packages\/ariakit-ui\/src\//.test(file) ||
      /^packages\/ariakit-utils\/src\//.test(file))
  ) {
    return true;
  }
  return false;
}

function getChangedFields(
  base: Record<string, unknown>,
  head: Record<string, unknown>,
) {
  const fields = new Set([...Object.keys(base), ...Object.keys(head)]);
  return [...fields].filter((field) => {
    return !isDeepStrictEqual(base[field], head[field]);
  });
}

function getStringRecord(value: unknown) {
  if (value === undefined) return {};
  if (!isRecord(value)) return;
  const record: Record<string, string> = {};
  for (const [key, item] of Object.entries(value)) {
    if (typeof item !== "string") return;
    record[key] = item;
  }
  return record;
}

function getChangedDependencyNames(
  base: Record<string, unknown>,
  head: Record<string, unknown>,
) {
  const names = new Set<string>();
  for (const field of dependencyFields) {
    if (isDeepStrictEqual(base[field], head[field])) continue;
    const baseDependencies = getStringRecord(base[field]);
    const headDependencies = getStringRecord(head[field]);
    if (!baseDependencies || !headDependencies) return;
    for (const name of new Set([
      ...Object.keys(baseDependencies),
      ...Object.keys(headDependencies),
    ])) {
      if (baseDependencies[name] !== headDependencies[name]) {
        names.add(name);
      }
    }
  }
  return [...names].sort();
}

function explainsLockfileChange(change: PackageJSONChange) {
  const dependencyNames = getChangedDependencyNames(change.base, change.head);
  return Boolean(dependencyNames?.length);
}

function hasOnlyFields(fields: string[], allowedFields: Set<string>) {
  return fields.every((field) => allowedFields.has(field));
}

function addPerfReason(
  plan: CIPlan,
  target: "chrome" | "node" | "both",
  reason: string,
) {
  if (target === "chrome" || target === "both") {
    plan.perf.chrome = true;
  }
  if (target === "node" || target === "both") {
    plan.perf.node = true;
  }
  addReason(plan, "perf", reason);
}

function addDependencyReason(
  plan: CIPlan,
  workflow: CIWorkflowName,
  file: string,
) {
  addReason(plan, workflow, `Dependency metadata: ${file}`);
}

function addDependencyTarget(
  plan: CIPlan,
  target: DependencyTarget,
  file: string,
) {
  const reason = `Dependency metadata: ${file}`;
  if (target === "perf_chrome") {
    addPerfReason(plan, "chrome", reason);
    return;
  }
  if (target === "perf_node") {
    addPerfReason(plan, "node", reason);
    return;
  }
  addReason(plan, target, reason);
}

function addPackageJSONReasons(plan: CIPlan, change: PackageJSONChange) {
  const file = normalizeCIPath(change.file);
  const fields = getChangedFields(change.base, change.head);
  const dependencyNames = getChangedDependencyNames(change.base, change.head);
  if (!dependencyNames) return false;
  const hasTypeDependencyChange = dependencyNames.some((name) => {
    return name.startsWith("@types/");
  });

  if (file === "package.json") {
    if (!hasOnlyFields(fields, dependencyFieldSet)) return false;
    if (dependencyNames.some((name) => !rootDependencyWorkflows.has(name))) {
      return false;
    }
    addDependencyReason(plan, "main", file);
    for (const name of dependencyNames) {
      const targets = rootDependencyWorkflows.get(name) ?? [];
      for (const target of targets) {
        addDependencyTarget(plan, target, file);
      }
    }
    return true;
  }

  const workspaceTargets = workspaceDependencyWorkflows.get(file);
  if (workspaceTargets) {
    if (!hasOnlyFields(fields, dependencyFieldSet)) return false;
    addDependencyReason(plan, "main", file);
    for (const target of workspaceTargets) {
      addDependencyTarget(plan, target, file);
    }
    return true;
  }

  if (!/^packages\/[^/]+\/package\.json$/.test(file)) return false;
  if (change.base.private === true) return false;
  if (change.head.private === true) return false;
  if (!hasOnlyFields(fields, publicPackageFields)) return false;
  if (
    fields.includes("version") &&
    (typeof change.base.version !== "string" ||
      typeof change.head.version !== "string")
  ) {
    return false;
  }
  addDependencyReason(plan, "main", file);
  if (hasTypeDependencyChange) {
    addDependencyReason(plan, "docs", file);
  }
  if (fields.some((field) => runtimeDependencyFieldSet.has(field))) {
    for (const target of publicPackageBaseTargets) {
      addDependencyTarget(plan, target, file);
    }
    if (isNodePerfPackage(file)) {
      addDependencyTarget(plan, "perf_node", file);
    }
    if (isOGImagePackage(file)) {
      addDependencyTarget(plan, "og_images", file);
    }
  }
  return true;
}

function addReason(plan: CIPlan, workflow: CIWorkflowName, reason: string) {
  plan.workflows[workflow] = true;
  const reasons = plan.reasons[workflow];
  if (!reasons.includes(reason)) {
    reasons.push(reason);
  }
}

function addFullCIReason(plan: CIPlan, file: string) {
  const reason = `Repository-wide CI input: ${file}`;
  for (const workflow of ciWorkflowNames) {
    if (workflow === "perf") {
      addPerfReason(plan, "both", reason);
      continue;
    }
    addReason(plan, workflow, reason);
  }
}

function addCLIPackageReasons(plan: CIPlan, file: string) {
  addReason(plan, "cli", `CLI input: ${file}`);
  if (isCLIFileInApp(file)) {
    addReason(plan, "app", `App input: ${file}`);
  }
}

function addCLIScriptReasons(plan: CIPlan, file: string) {
  addReason(plan, "app", `App input: ${file}`);
  if (isTestFile(file)) return;
  addReason(plan, "cli", `CLI input: ${file}`);
}

// The speed tests run without the Plus examples.
function addPlusReasons(plan: CIPlan, file: string) {
  addReason(plan, "app", `App input: ${file}`);
  addReason(plan, "og_images", `OG image input: ${file}`);
  addReason(plan, "cli", `CLI input: ${file}`);
}

function addFileReasons(plan: CIPlan, file: string) {
  if (isPlusPath(file)) {
    addPlusReasons(plan, file);
    return;
  }

  if (isCLIScriptPath(file)) {
    addCLIScriptReasons(plan, file);
    return;
  }

  if (isNodeBenchmarkPath(file)) {
    addPerfReason(plan, "node", `Node benchmark input: ${file}`);
    return;
  }

  // Main runs the tests, type check, and build of the dashboard, and nothing
  // else imports it. Only admin/package.json stays subject to manifest rules.
  if (file.startsWith("admin/") && file !== "admin/package.json") {
    return;
  }

  if (isAppUnitTest(file)) return;

  if (isFullCIPath(file)) {
    addFullCIReason(plan, file);
    return;
  }

  const packageRuntime = isPackageRuntimePath(file);
  // The app and dashboard use the private UI package. Main checks the
  // dashboard.
  const publicPackageRuntime =
    packageRuntime && !file.startsWith("packages/ariakit-ui/src/");
  let matched = false;
  if (/^(?:app|nextjs)\//.test(file) || packageRuntime) {
    addReason(plan, "app", `App input: ${file}`);
    matched = true;
  }

  if (isChromePerfAppPath(file) || packageRuntime) {
    addPerfReason(plan, "chrome", `Performance-sensitive runtime: ${file}`);
    matched = true;
  }

  if (packageRuntime && isNodePerfPackage(file)) {
    addPerfReason(plan, "node", `Node benchmark runtime: ${file}`);
    matched = true;
  }

  if (publicPackageRuntime) {
    addReason(plan, "release_preview", `Publishable package input: ${file}`);
    matched = true;
  }

  if (publicPackageRuntime || /^packages\/[^/]+\/readme\.md$/i.test(file)) {
    addReason(plan, "docs", `API documentation input: ${file}`);
    matched = true;
  }

  if (/^(?:website|guide)\//.test(file) || publicPackageRuntime) {
    addReason(plan, "plus", `Plus website input: ${file}`);
    matched = true;
  }

  if (isOGImageInputPath(file)) {
    addReason(plan, "og_images", `OG image input: ${file}`);
    matched = true;
  }

  if (isCLIServerPath(file)) {
    addReason(plan, "cli", `CLI input: ${file}`);
    matched = true;
  }

  if (file.startsWith(".changeset/") || file.startsWith("templates/")) {
    addReason(plan, "release_preview", `Release preview input: ${file}`);
    matched = true;
  }

  const safelyCoveredByMain =
    isMarkdown(file) ||
    file.startsWith("examples/") ||
    (file.startsWith("packages/") && isTestFile(file));
  if (!matched && !safelyCoveredByMain) {
    addFullCIReason(plan, file);
  }
}

/**
 * The program runs on macOS and Windows only before a release, because we have
 * few machines with macOS, and when the test for these systems changes.
 */
export function needsAllSystems(
  changedFiles: string[],
  packageJSONChanges: PackageJSONChange[],
) {
  const files = changedFiles.map(normalizeCIPath);
  if (files.includes("packages/ariakit/src/test-package.ts")) return true;
  const change = packageJSONChanges.find(({ file }) => {
    return normalizeCIPath(file) === "packages/ariakit/package.json";
  });
  if (!change) return false;
  const { base, head } = change;
  // The first release can keep the version, and only remove `private`.
  return base.version !== head.version || base.private !== head.private;
}

/**
 * Without a label of a test group, no test is skipped. So labels can only make
 * the plan smaller, and a missing or unknown label runs too many tests, not too
 * few.
 */
function getSkippedTests(labels: string[]) {
  const isSelected = (group: CITestGroup) => labels.includes(`ci: ${group}`);
  if (!ciTestGroups.some(isSelected)) return [];
  return ciTestGroups.filter((group) => !isSelected(group));
}

export function createCIPlan(
  changedFiles: string[],
  options: CreateCIPlanOptions = {},
) {
  const files = [
    ...new Set(changedFiles.map(normalizeCIPath).filter(Boolean)),
  ].sort();
  const packageJSONChanges = new Map(
    (options.packageJSONChanges ?? []).map((change) => {
      return [normalizeCIPath(change.file), change] as const;
    }),
  );
  const changedPackageJSONFiles = files.filter((file) => {
    return /(?:^|\/)package\.json$/.test(file);
  });
  const changedPackageJSONFileSet = new Set(changedPackageJSONFiles);
  const hasScopedPackageJSONChanges =
    changedPackageJSONFiles.length > 0 &&
    changedPackageJSONFiles.every((file) => {
      const change = packageJSONChanges.get(file);
      return change ? explainsLockfileChange(change) : false;
    });
  const changedLockfileImporters = options.changedLockfileImporters ?? [];
  const hasScopedLockfileChanges =
    changedLockfileImporters.length > 0 &&
    changedLockfileImporters.every((importer) => {
      const file =
        importer === "." ? "package.json" : `${importer}/package.json`;
      return changedPackageJSONFileSet.has(normalizeCIPath(file));
    });
  const workflows: Record<CIWorkflowName, boolean> = {
    main: false,
    app: false,
    perf: false,
    plus: false,
    release_preview: false,
    docs: false,
    og_images: false,
    cli: false,
  };
  const reasons: Record<CIWorkflowName, string[]> = {
    main: [],
    app: [],
    perf: [],
    plus: [],
    release_preview: [],
    docs: [],
    og_images: [],
    cli: [],
  };
  const plan: CIPlan = {
    version: 1,
    baseRef: options.baseRef ?? "",
    files,
    workflows,
    perf: { chrome: false, node: false },
    skippedTests: getSkippedTests(options.labels ?? []),
    reasons,
  };

  addReason(plan, "main", "Core checks run on every PR");
  for (const file of files) {
    // Manifest and importer diffs together establish whether the generated
    // lockfile is fully attributable to the changed manifests.
    if (
      file === "pnpm-lock.yaml" &&
      hasScopedPackageJSONChanges &&
      hasScopedLockfileChanges
    ) {
      continue;
    }
    // The package and its test projects have their own manifests and config
    // files, which must not start the checks of the published components.
    if (isCLIPackagePath(file)) {
      addCLIPackageReasons(plan, file);
      continue;
    }
    const packageJSONChange = packageJSONChanges.get(file);
    if (packageJSONChange && addPackageJSONReasons(plan, packageJSONChange)) {
      continue;
    }
    addFileReasons(plan, file);
  }

  if (plan.baseRef && plan.baseRef !== "main") {
    plan.workflows.release_preview = false;
    plan.reasons.release_preview = [];
  }

  if (plan.skippedTests.includes("perf")) {
    plan.workflows.perf = false;
    plan.perf = { chrome: false, node: false };
    plan.reasons.perf = [];
  }

  // A fork has no key for the Plus examples that the images show, and the
  // workflow can't add a commit to it.
  if (options.isFork) {
    plan.workflows.og_images = false;
    plan.reasons.og_images = [];
  }

  return plan;
}

export function getChangedFiles(base: string, head: string) {
  const output = execFileSync(
    "git",
    [
      "diff",
      "--find-renames",
      "--name-status",
      "--diff-filter=ACDMRTUXB",
      "-z",
      `${base}...${head}`,
    ],
    { encoding: "utf-8", maxBuffer: 10 * 1024 * 1024 },
  );
  return parseChangedFiles(output);
}

function readPackageJSON(revision: string, file: string) {
  try {
    const value = readRevisionFile(revision, file);
    if (value === undefined) return;
    const packageJSON: unknown = JSON.parse(value);
    if (!isRecord(packageJSON)) return;
    return packageJSON;
  } catch {
    return;
  }
}

function readRevisionFile(revision: string, file: string) {
  try {
    return execFileSync("git", ["show", `${revision}:${file}`], {
      encoding: "utf-8",
      maxBuffer: 10 * 1024 * 1024,
      stdio: ["ignore", "pipe", "ignore"],
    });
  } catch {
    return;
  }
}

function parseLockfileImporters(value: string) {
  // pnpm can write a separate document for the package manager. Both documents
  // have a root importer, but only the workspace lists our packages.
  const documents = value.replaceAll("\r\n", "\n").split(/^---$/m);
  if (documents[0] === "") {
    documents.shift();
  }
  const workspace = documents.pop();
  if (!workspace) return;
  if (documents.length > 1) return;
  const [manager] = documents;
  if (
    manager != null &&
    !manager.includes("\n    packageManagerDependencies:")
  ) {
    return;
  }
  const lines = workspace.split("\n");
  const importersIndex = lines.indexOf("importers:");
  if (importersIndex < 0) return;
  if (importersIndex !== lines.lastIndexOf("importers:")) return;
  if (lines.includes("    packageManagerDependencies:")) return;
  const settings = lines.slice(0, importersIndex).join("\n");

  const importers = new Map<string, string>();
  let currentImporter: string | undefined;
  let currentBlock: string[] = [];
  const saveCurrentImporter = () => {
    if (!currentImporter) return true;
    if (importers.has(currentImporter)) return false;
    importers.set(currentImporter, currentBlock.join("\n").trimEnd());
    return true;
  };

  for (let index = importersIndex + 1; index < lines.length; index++) {
    const line = lines[index];
    if (line === undefined) return;
    if (line && !line.startsWith(" ")) {
      if (!/^[^:\s][^:]*:/.test(line)) return;
      break;
    }
    const match = /^  ([a-zA-Z0-9._@/-]+):(?: \{\})?$/.exec(line);
    if (match) {
      if (!saveCurrentImporter()) return;
      currentImporter = match[1];
      currentBlock = [line];
      continue;
    }
    if (!line) {
      if (currentImporter) currentBlock.push(line);
      continue;
    }
    if (!currentImporter) return;
    if (!/^ {4}(?: {2})*[^#\s][^:]*:/.test(line)) return;
    currentBlock.push(line);
  }
  if (!saveCurrentImporter()) return;
  if (importers.size === 0) return;
  return { manager, settings, importers };
}

export function parseLockfileImporterChanges(base: string, head: string) {
  const before = parseLockfileImporters(base);
  const after = parseLockfileImporters(head);
  if (!before) return;
  if (!after) return;
  if (before.manager !== after.manager) return;
  if (before.settings !== after.settings) return;
  const baseImporters = before.importers;
  const headImporters = after.importers;
  if (baseImporters.size !== headImporters.size) return;
  for (const importer of baseImporters.keys()) {
    if (!headImporters.has(importer)) return;
  }
  return [...baseImporters.keys()]
    .filter((importer) => {
      return baseImporters.get(importer) !== headImporters.get(importer);
    })
    .sort();
}

export function getPackageJSONChanges(
  base: string,
  head: string,
  files: string[],
) {
  const mergeBase = execFileSync("git", ["merge-base", base, head], {
    encoding: "utf-8",
  }).trim();
  const changes: PackageJSONChange[] = [];
  for (const changedFile of files) {
    const file = normalizeCIPath(changedFile);
    if (!/(?:^|\/)package\.json$/.test(file)) continue;
    const basePackageJSON = readPackageJSON(mergeBase, file);
    const headPackageJSON = readPackageJSON(head, file);
    if (!basePackageJSON || !headPackageJSON) continue;
    changes.push({
      file,
      base: basePackageJSON,
      head: headPackageJSON,
    });
  }
  return changes;
}

export function getLockfileImporterChanges(
  base: string,
  head: string,
  files: string[],
) {
  if (!files.map(normalizeCIPath).includes("pnpm-lock.yaml")) return;
  const mergeBase = execFileSync("git", ["merge-base", base, head], {
    encoding: "utf-8",
  }).trim();
  const baseLockfile = readRevisionFile(mergeBase, "pnpm-lock.yaml");
  const headLockfile = readRevisionFile(head, "pnpm-lock.yaml");
  if (baseLockfile === undefined || headLockfile === undefined) return;
  return parseLockfileImporterChanges(baseLockfile, headLockfile);
}

export function parseChangedFiles(output: string) {
  const fields = output.split("\0");
  const files: string[] = [];
  let index = 0;
  while (index < fields.length) {
    const status = fields[index++];
    if (!status) break;
    const file = fields[index++];
    if (!file) {
      throw new Error(`Missing path for git diff status: ${status}`);
    }
    files.push(file);
    if (status.startsWith("R") || status.startsWith("C")) {
      const destination = fields[index++];
      if (!destination) {
        throw new Error(`Missing destination for git diff status: ${status}`);
      }
      files.push(destination);
    }
  }
  return files;
}

function parseJSON(value: string, label: string) {
  try {
    const parsed: unknown = JSON.parse(value);
    return parsed;
  } catch (error) {
    throw new Error(`Invalid ${label} JSON`, { cause: error });
  }
}

export function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === "object" && !Array.isArray(value);
}

function parseCIPlan(value: string) {
  const plan = parseJSON(value, "CI plan");
  if (!isRecord(plan)) {
    throw new Error("CI plan must be an object");
  }
  if (plan.version !== 1) {
    throw new Error(`Unsupported CI plan version: ${String(plan.version)}`);
  }
  if (!isRecord(plan.workflows)) {
    throw new Error("CI plan is missing workflows");
  }
  for (const workflow of ciWorkflowNames) {
    // The planner comes from the base branch, and the gate comes from the pull
    // request. A base without the CLI workflow plans nothing for it.
    if (workflow === "cli" && plan.workflows.cli === undefined) continue;
    if (typeof plan.workflows[workflow] !== "boolean") {
      throw new Error(`CI plan is missing workflow: ${workflow}`);
    }
  }
  return {
    version: 1,
    workflows: {
      main: plan.workflows.main === true,
      app: plan.workflows.app === true,
      perf: plan.workflows.perf === true,
      plus: plan.workflows.plus === true,
      release_preview: plan.workflows.release_preview === true,
      docs: plan.workflows.docs === true,
      og_images: plan.workflows.og_images === true,
      cli: plan.workflows.cli === true,
    },
  } satisfies CIGatePlan;
}

function parseCIResults(value: string) {
  const results = parseJSON(value, "CI results");
  if (!isRecord(results)) {
    throw new Error("CI results must be an object");
  }
  const parsedResults: CIResults = {};
  for (const [name, result] of Object.entries(results)) {
    if (!isRecord(result)) continue;
    parsedResults[name] = {
      result: typeof result.result === "string" ? result.result : undefined,
    };
  }
  return parsedResults;
}

function getCIPlanFailure(results: CIResults) {
  const result = results.plan?.result;
  if (result === "success") return;
  return `plan: expected success, received ${result}`;
}

function throwCIGateFailures(failures: string[]) {
  if (failures.length === 0) return;
  throw new Error(`CI gate failed:\n- ${failures.join("\n- ")}`);
}

export function assertCIGate(plan: CIGatePlan, results: CIResults) {
  const failures: string[] = [];
  const planFailure = getCIPlanFailure(results);
  if (planFailure) {
    failures.push(planFailure);
  }

  // The check of the Plus examples needs no plan, because it always runs.
  const plusResult = results.plus_examples?.result;
  if (plusResult !== "success") {
    failures.push(`plus_examples: expected success, received ${plusResult}`);
  }

  for (const workflow of ciWorkflowNames) {
    const expected = plan.workflows[workflow] ? "success" : "skipped";
    const actual = results[workflow]?.result;
    if (actual !== expected) {
      failures.push(`${workflow}: expected ${expected}, received ${actual}`);
    }
  }

  throwCIGateFailures(failures);
}

function hasCIResult(results: CIResults, value: string) {
  return Object.values(results).some((result) => result?.result === value);
}

async function requestGitHub(
  options: GitHubOptions,
  path: string,
  init: RequestInit = {},
) {
  const url = `https://api.github.com/repos/${options.repository}/${path}`;
  return fetch(url, {
    ...init,
    headers: {
      Accept: "application/vnd.github+json",
      Authorization: `Bearer ${options.token}`,
      "X-GitHub-Api-Version": "2022-11-28",
    },
  });
}

export async function fetchGitHubJSON(options: GitHubOptions, path: string) {
  const response = await requestGitHub(options, path);
  if (!response.ok) {
    throw new Error(`GitHub API request failed (${response.status}): ${path}`);
  }
  const json: unknown = await response.json();
  return json;
}

function getHeadRepository(run: Record<string, unknown>) {
  if (!isRecord(run.head_repository)) return;
  const name = run.head_repository.full_name;
  if (typeof name !== "string") return;
  return name;
}

// Finds a newer run of this workflow for the same pull request head, which is
// what cancels this run through the concurrency group. A wrong match only turns
// a failed gate into a cancelled one, which still blocks merging.
async function fetchNewerCIRunURL(options: RunCIGateOptions) {
  const currentRun = await fetchGitHubJSON(
    options,
    `actions/runs/${options.runId}`,
  );
  if (!isRecord(currentRun)) return;
  const { id, workflow_id, head_branch, event } = currentRun;
  if (typeof id !== "number") return;
  if (typeof workflow_id !== "number") return;
  if (typeof head_branch !== "string") return;
  if (typeof event !== "string") return;
  const headRepository = getHeadRepository(currentRun);
  const query = new URLSearchParams({ branch: head_branch, event });
  const response = await fetchGitHubJSON(
    options,
    `actions/workflows/${workflow_id}/runs?${query}`,
  );
  if (!isRecord(response)) return;
  if (!Array.isArray(response.workflow_runs)) return;
  for (const run of response.workflow_runs) {
    if (!isRecord(run)) continue;
    if (typeof run.id !== "number") continue;
    if (run.id <= id) continue;
    if (getHeadRepository(run) !== headRepository) continue;
    if (typeof run.html_url !== "string") continue;
    return run.html_url;
  }
  return;
}

// The runner stops this job shortly after the force-cancel request. This
// timeout only bounds the wait if that never happens.
const ciCancelTimeout = 120_000;

async function cancelCIGate(options: RunCIGateOptions, newerRunURL: string) {
  const response = await requestGitHub(
    options,
    `actions/runs/${options.runId}/force-cancel`,
    { method: "POST" },
  );
  if (!response.ok) {
    // Fork pull requests get a read-only token, so their gate still fails.
    throw new Error(
      `This CI run was replaced by ${newerRunURL}, but the gate could not cancel itself (${response.status})`,
    );
  }
  console.log(
    `This CI run was replaced by ${newerRunURL}. Cancelling the gate.`,
  );
  await new Promise((resolve) => setTimeout(resolve, ciCancelTimeout));
  throw new Error("This CI run was replaced, but the gate is still running");
}

export function serializeCIGatePlan(plan: CIPlan) {
  return JSON.stringify({
    version: plan.version,
    workflows: plan.workflows,
  } satisfies CIGatePlan);
}

/**
 * Reads the labels at the time of the plan. An agent adds them after it opens
 * the pull request, and each one starts a new run, whose event may not have the
 * other ones yet.
 */
export async function fetchCILabels({
  pullRequest,
  ...options
}: FetchCILabelsOptions) {
  try {
    const labels = await fetchGitHubJSON(
      options,
      `issues/${pullRequest}/labels?per_page=100`,
    );
    if (!Array.isArray(labels)) return [];
    return labels.filter(isRecord).map((label) => String(label.name));
  } catch (error) {
    console.error(error);
    return [];
  }
}

export function runCIPlan(options: RunCIPlanOptions) {
  const files = getChangedFiles(options.base, options.head);
  const packageJSONChanges = getPackageJSONChanges(
    options.base,
    options.head,
    files,
  );
  const plan = createCIPlan(files, {
    baseRef: options.baseRef,
    isFork: options.isFork,
    labels: options.labels,
    changedLockfileImporters: getLockfileImporterChanges(
      options.base,
      options.head,
      files,
    ),
    packageJSONChanges,
  });
  const allSystems = needsAllSystems(files, packageJSONChanges);
  for (const workflow of ciWorkflowNames) {
    appendFileSync(
      options.output,
      `${workflow}=${String(plan.workflows[workflow])}\n`,
    );
  }
  appendFileSync(options.output, `perf_chrome=${String(plan.perf.chrome)}\n`);
  appendFileSync(options.output, `perf_node=${String(plan.perf.node)}\n`);
  appendFileSync(options.output, `cli_all_systems=${allSystems}\n`);
  const skippedTests = plan.skippedTests.join(" ");
  appendFileSync(options.output, `skip_tests=${skippedTests}\n`);
  appendFileSync(options.output, `plan=${serializeCIGatePlan(plan)}\n`);

  console.log(`Changed files (${files.length}):`);
  for (const file of files) {
    console.log(`- ${file}`);
  }
  if (skippedTests) {
    console.log(`Tests that the labels leave out: ${skippedTests}`);
  }
  console.log("CI plan:");
  for (const workflow of ciWorkflowNames) {
    const state = plan.workflows[workflow] ? "run" : "skip";
    const perfEngines =
      workflow === "perf" && plan.workflows.perf
        ? ` [${[plan.perf.chrome && "chrome", plan.perf.node && "node"].filter(Boolean).join(", ")}]`
        : "";
    const reason = plan.reasons[workflow].join("; ");
    console.log(
      `- ${workflow}: ${state}${perfEngines}${reason ? ` (${reason})` : ""}`,
    );
  }
}

export async function runCIGate(options: RunCIGateOptions) {
  const results = parseCIResults(options.results);
  // This job runs with always() even after a newer push cancels the run. A
  // cancelled gate still blocks merging, unlike a skipped one, without
  // reporting a failure.
  // https://github.com/ariakit/ariakit/issues/8196
  if (hasCIResult(results, "cancelled") && !hasCIResult(results, "failure")) {
    const newerRunURL = await fetchNewerCIRunURL(options);
    if (newerRunURL) {
      await cancelCIGate(options, newerRunURL);
    }
    // A job that reaches its timeout is also cancelled, without a newer run.
    console.error("This CI run was cancelled, and no newer run replaced it.");
  }
  // A cancelled or failed plan job produces no plan output.
  const planFailure = getCIPlanFailure(results);
  if (planFailure) {
    throwCIGateFailures([planFailure]);
  }
  if (!options.plan) {
    throw new Error("Missing CI plan");
  }
  const plan = parseCIPlan(options.plan);
  assertCIGate(plan, results);
  console.log("All planned CI workflows completed with the expected result.");
}
