import { statSync } from "node:fs";
import { dirname, join, relative, resolve } from "node:path";
import tailwindcss from "@tailwindcss/vite";
import reactPlugin from "@vitejs/plugin-react";
import { playwright } from "@vitest/browser-playwright";
import { globSync } from "glob";
import { version as reactVersion } from "react";
import reactForwardRef from "rolldown-plugin-react-forward-ref";
import solidPlugin from "vite-plugin-solid";
import { configDefaults, defineConfig } from "vitest/config";
import type { BrowserConfigOptions, Reporter } from "vitest/node";
import { getPreviewLoadContext } from "./app/src/lib/code-files.ts";
import type { PreviewLoadContext } from "./app/src/lib/code-files.ts";
import { previewConfig } from "./app/src/lib/preview-config.ts";
import {
  getPreviewIdFromDir,
  resolvePreviewRoots,
} from "./app/src/lib/preview-discovery.ts";
import { sourcePlugin } from "./app/src/lib/source.ts";
import {
  frameworks,
  getVitestFrameworkExclude,
  getVitestInclude,
} from "./app/src/test-utils/test-files.ts";
import type { Framework } from "./app/src/test-utils/test-files.ts";

const rootDir = process.cwd();
const srcDir = join(rootDir, "app/src");
const previewRoots = resolvePreviewRoots({ ...previewConfig, srcDir });
const previewDirs = previewConfig.roots.map(({ dir }) => dir);
const previews = `app/src/{${previewDirs.join(",")}}/**`;
const isReact18 = reactVersion.startsWith("18.");

const react19Tests = [
  // These previews use React 19 APIs or depend on React Router 8.
  "app/src/docs/styles/utilities/ak-frame/{concentric-radius,glider-radius}/**",
  "app/src/recipes/code-block/browser-highlighting/**",
  "app/src/recipes/navigation/**",
  "app/src/recipes/tabs/react-router/**",
  "app/src/sandbox/button-form-status-4540/**",
  "app/src/sandbox/button-ref-cleanup/**",
  // React 18 paints the previous active item after filtering and stalls
  // while rendering the virtualized version of this regression.
  "app/src/sandbox/combobox-active-id-3914/chrome.test.ts",
];

function frameworkPlugins(framework: Framework) {
  if (framework === "solid") return [solidPlugin()];
  return [
    isReact18 &&
      reactForwardRef({
        include: "packages/ariakit-ui/src/components/**/*.react.tsx",
        elementFactories: [
          {
            source: "../react-utils/create-render.react.ts",
            imported: "createRender",
          },
          {
            source: "../react-utils/create-render.react.ts",
            imported: "createOptionalRender",
          },
        ],
      }),
    reactPlugin(),
  ];
}

const engines = [
  { name: "chrome", browser: "chromium", retry: 1 },
  { name: "firefox", browser: "firefox", retry: 2 },
  { name: "safari", browser: "webkit", retry: 3 },
] as const;

// Only collect a shared test for frameworks with an entry in the same folder.
// The file name selects the engines, as in chrome.test.ts, browser.test.ts, or
// layout.chrome-firefox.test.ts. See app/src/test-utils/test-files.ts.
function browserInstances(framework: Framework) {
  const dirs = globSync(`${previews}/index.${framework}.tsx`).map(dirname);
  return engines.map(({ name, browser, retry }) => {
    const pattern = getVitestInclude(name);
    const include = dirs.map((dir) => `${dir}/${pattern}`);
    return {
      name: `${framework}-${name}`,
      browser,
      include,
      retry: process.env.CI ? retry : 0,
      provider:
        browser === "chromium"
          ? playwright({ launchOptions: { channel: "chromium" } })
          : playwright(),
    };
  });
}

interface ServerModule {
  load: (context: PreviewLoadContext) => object | Promise<object>;
}

const domOverrides = ["**/*.dom.test.{ts,tsx}"];
const domTests = [
  ...domOverrides,
  "packages/ariakit-!(scripts|react*|solid*)/src/**/*test.{ts,tsx}",
];

function packageTests(framework: Framework) {
  return [
    `packages/ariakit-${framework}*/src/**/{test,!(*.dom).test}.{ts,tsx}`,
    `packages/*/src/**/*${framework}.test.{ts,tsx}`,
    `${previews}/{${framework},*.${framework}}.jsdom.test.{ts,tsx}`,
  ];
}

const setupFiles = ["./vitest.setup.ts"];

// A browser can stop reporting a file before its test timeout even starts.
// Check progress from Node, outside the browser.
// https://github.com/vitest-dev/vitest/issues/11243
function browserStallReporter(): Reporter {
  let timer: NodeJS.Timeout | undefined;
  const progress = () => {
    timer?.refresh();
  };
  return {
    onTestRunStart(specs) {
      if (!specs.some((spec) => spec.pool === "browser")) return;
      // The longest browser test has a 90s timeout. Each retry runs the preview
      // setup hook again, so it gets a fresh interval too.
      timer = setTimeout(() => {
        console.error("Vitest reported no progress for 3 minutes.");
        for (const spec of specs) {
          const state = spec.testModule?.state();
          if (state === "passed") continue;
          if (state === "failed") continue;
          if (state === "skipped") continue;
          const file = relative(rootDir, spec.moduleId);
          console.error(
            `Unfinished [${spec.project.name}] ${file} (${state ?? "not loaded"})`,
          );
        }
        // Vitest's graceful cancellation waits for the stalled file.
        process.exit(1);
      }, 3 * 60_000).unref();
    },
    onHookStart: progress,
    onTestCaseResult: progress,
    onTestModuleEnd: progress,
    onTestRunEnd() {
      clearTimeout(timer);
      timer = undefined;
    },
  };
}

// Workers in one browser share its clipboard, even in separate contexts. Queue
// only tests that copy or paste. A closed page must give up its turn.
let clipboardReady = Promise.resolve();
const clipboardOwners = new Map<string, () => void>();

export default defineConfig({
  root: rootDir,
  test: {
    watch: false,
    reporters:
      process.env.GITHUB_ACTIONS === "true"
        ? [...configDefaults.reporters, browserStallReporter()]
        : configDefaults.reporters,
    // The setup files import a glob of previews. Editing one entry would
    // otherwise rerun every test that imports the same setup file.
    watchTriggerPatterns: [
      {
        pattern:
          /\/(index\.(react|solid)\.tsx|index\.server\.ts|preview\.json)$/,
        testsToRun(file) {
          const dir = dirname(file);
          if (!getPreviewIdFromDir(previewRoots, dir)) return;
          const tests = globSync("*.test.{ts,tsx}", {
            cwd: dir,
            absolute: true,
          });
          return tests.length ? tests : undefined;
        },
      },
    ],
    testTimeout: 10_000,
    attachmentsDir: "test-results/vitest",
    environmentOptions: {
      happyDOM: {
        // Package tests exercise same-origin frames.
        settings: { enableIframePageLoading: true },
      },
    },
    // The dashboard runs its tests in the Workers runtime, with its own config.
    exclude: [...configDefaults.exclude, ".claude/**", "admin/**"],
    coverage: { include: ["packages/*/src/**/*.{ts,tsx}"] },
    projects: [
      {
        extends: true,
        plugins: [sourcePlugin(previewRoots)],
        test: {
          name: "node",
          environment: "node",
          setupFiles,
          include: ["**/*test.{ts,tsx}"],
          exclude: [
            `${previews}/*test.{ts,tsx}`,
            ...domTests,
            ...frameworks.flatMap(packageTests),
          ],
        },
      },
      {
        extends: true,
        test: {
          name: "dom",
          environment: "happy-dom",
          setupFiles,
          include: domTests,
          exclude: frameworks.flatMap(packageTests),
        },
      },
      ...frameworks.map((framework) => ({
        extends: true as const,
        plugins: frameworkPlugins(framework),
        test: {
          name: framework,
          environment: "happy-dom",
          setupFiles,
          include: packageTests(framework),
          exclude: domOverrides,
        },
      })),
      ...frameworks.map((framework) => ({
        extends: true as const,
        plugins: [...frameworkPlugins(framework), tailwindcss()],
        publicDir: "app/public",
        resolve: {
          alias: {
            // The Tailwind plugin resolves packages in CSS from the root, which
            // doesn't have this one. In a worktree inside the main checkout,
            // the lookup would go on to the node_modules of that checkout.
            "@ariakit/tailwind": join(
              rootDir,
              "packages/ariakit-tailwind/src/output.css",
            ),
          },
        },
        // In test mode, Ariakit treats every mousemove as pointer movement.
        // https://github.com/ariakit/ariakit/pull/8923#discussion_r4990363225
        define: { "process.env.NODE_ENV": JSON.stringify("development") },
        optimizeDeps: {
          // Scan the lazy previews up front. A late dependency discovery
          // reloads the browser while its tests are running.
          entries: [`${previews}/index.${framework}.tsx`],
          // Match the WordPress dependency workaround in app/astro.config.ts.
          exclude: ["@ariakit/react"],
        },
        test: {
          name: `previews-${framework}`,
          testTimeout: 30_000,
          expect: { poll: { timeout: 5_000 } },
          include: [],
          setupFiles: [`./vitest.setup.${framework}.tsx`],
          exclude: [
            `${previews}/${getVitestFrameworkExclude(framework)}`,
            ...(isReact18 ? react19Tests : []),
          ],
          browser: {
            enabled: true,
            headless: true,
            viewport: { width: 1280, height: 720 },
            // Capturing the DOM after each action is costly on large previews.
            // A focused run can opt in with --browser.traceView=on.
            traceView: false,
            dependencySourcemaps: false,
            screenshotDirectory: "test-results/browser",
            instances: browserInstances(framework),
            commands: {
              async loadProps({ testPath, project }) {
                if (!testPath) throw new Error("Missing test path");
                const dir = dirname(resolve(testPath));
                const id = getPreviewIdFromDir(previewRoots, dir);
                if (!id) throw new Error(`Invalid preview directory ${dir}`);
                const serverFile = join(dir, "index.server.ts");
                const file = statSync(serverFile, { throwIfNoEntry: false });
                if (!file) return {};
                // Vitest caches server imports across watch reruns.
                const moduleId = project.globalConfig.watch
                  ? `${serverFile}?mtime=${file.mtime.getTime()}`
                  : serverFile;
                const { load } = await project.import<ServerModule>(moduleId);
                return load(getPreviewLoadContext(id));
              },
              emulateMedia: ({ page }, media) => page.emulateMedia(media),
              // Locator.wheel() would move the pointer before scrolling.
              wheel: ({ page }, x, y) => page.mouse.wheel(x, y),
              async lockClipboard({ page, context, sessionId }) {
                if (context.browser()?.browserType().name() === "chromium") {
                  await context.grantPermissions(
                    ["clipboard-read", "clipboard-write"],
                    { origin: new URL(page.url()).origin },
                  );
                }
                const previous = clipboardReady;
                const { promise, resolve } = Promise.withResolvers<void>();
                clipboardReady = previous.then(() => promise);
                const release = () => {
                  page.off("close", release);
                  clipboardOwners.delete(sessionId);
                  resolve();
                };
                clipboardOwners.set(sessionId, release);
                page.once("close", release);
                await previous;
              },
              unlockClipboard({ sessionId }) {
                clipboardOwners.get(sessionId)?.();
              },
              // The test iframe can lack focus or recent user input.
              // https://github.com/ariakit/ariakit/pull/8923#discussion_r4990363022
              writeClipboard: ({ page }, text: string) =>
                page.evaluate(
                  (value) => navigator.clipboard.writeText(value),
                  text,
                ),
            },
          } satisfies BrowserConfigOptions,
        },
      })),
    ],
  },
});
