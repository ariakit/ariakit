import { appendFileSync, readFileSync, statSync } from "node:fs";
import { dirname, join, relative, resolve } from "node:path";
import tailwindcss from "@tailwindcss/vite";
import reactPlugin from "@vitejs/plugin-react";
import {
  playwright,
  PlaywrightBrowserProvider,
} from "@vitest/browser-playwright";
import { globSync } from "glob";
import { version as reactVersion } from "react";
import reactForwardRef from "rolldown-plugin-react-forward-ref";
import type { ViteDevServer } from "vite";
import solidPlugin from "vite-plugin-solid";
import { configDefaults, defineConfig } from "vitest/config";
import type { BrowserConfigOptions, BrowserProviderOption } from "vitest/node";
import { getPreviewLoadContext } from "./app/src/lib/code-files.ts";
import type { PreviewLoadContext } from "./app/src/lib/code-files.ts";
import {
  hasPlusExamples,
  plusStylesPlugin,
} from "./app/src/lib/plus-folder.ts";
import { missingPlusPlugin } from "./app/src/lib/plus-missing.ts";
import { previewConfig } from "./app/src/lib/preview-config.ts";
import {
  getPreviewIdFromDir,
  resolvePreviewRoots,
} from "./app/src/lib/preview-discovery.ts";
import { sourcePlugin } from "./app/src/lib/source.ts";
import { lowerCss } from "./app/src/test-utils/lower-css.ts";
import { hasPhotos, routePhotos } from "./app/src/test-utils/photos.ts";
import {
  frameworks,
  getVitestFrameworkExclude,
  getVitestInclude,
} from "./app/src/test-utils/test-files.ts";
import type { Framework } from "./app/src/test-utils/test-files.ts";
import { browserStallReporter } from "./vitest.browser-stall.ts";
import { watchFrames } from "./vitest.chromium-watch.ts";

declare module "vitest/browser" {
  interface BrowserCommands {
    __vitest_viewport(size: { width: number; height: number }): Promise<void>;
  }
}

const rootDir = process.cwd();
const srcDir = join(rootDir, "app/src");
const previewRoots = resolvePreviewRoots({ ...previewConfig, srcDir });
// It throws in CI when the tests would run without the Plus examples.
hasPlusExamples(srcDir);
const previewDirs = previewConfig.roots.map(({ dir }) => dir);
const previews = `app/src/{${previewDirs.join(",")}}/**`;
const isReact18 = reactVersion.startsWith("18.");
const isCI = Boolean(process.env.CI);

function toPreviewDir(file: string) {
  return `/${dirname(file).replaceAll("\\", "/")}`;
}

// In CI, preview files do not change during a run, so pre-scanning once avoids
// thousands of per-test IPC calls for previews without photos or server props.
const ciServerPropDirs = isCI
  ? globSync(`${previews}/index.server.ts`).map(toPreviewDir)
  : null;
const ciPhotoDirs = isCI
  ? [
      ...new Set(
        globSync(`${previews}/index.*.tsx`)
          .map(dirname)
          .filter((dir) => hasPhotos(relative(srcDir, resolve(rootDir, dir)))),
      ),
    ].map((dir) => `/${dir.replaceAll("\\", "/")}`)
  : null;

const react19Tests = [
  // These previews use React 19 APIs or depend on React Router 8.
  "app/src/docs/styles/**",
  "app/src/plus/recipes/code-block/browser-highlighting/**",
  "app/src/recipes/navigation/**",
  "app/src/recipes/tabs/react-router/**",
  "app/src/sandbox/button-form-status-4540/**",
  "app/src/sandbox/button-ref-cleanup/**",
  "app/src/sandbox/combobox-select-9024/action.browser.test.ts",
  // React 18 paints the previous active item after filtering and stalls
  // while rendering the virtualized version of this regression.
  "app/src/sandbox/combobox-active-id-3914/chrome.test.ts",
];

function frameworkPlugins(framework: Framework) {
  if (framework === "solid") return [solidPlugin()];
  return [
    isReact18 &&
      reactForwardRef({
        include: [
          "packages/ariakit-ui/src/components/**/*.react.tsx",
          "app/src/plus/ui/components/**/*.react.tsx",
        ],
        elementFactories: [
          "../react-utils/create-render.react.ts",
          "@ariakit/ui/react-utils/create-render.react",
        ].flatMap((source) => [
          { source, imported: "createRender" },
          { source, imported: "createOptionalRender" },
        ]),
      }),
    reactPlugin(),
  ];
}

// Fits every viewport that the tests set. The height also fits the body of a
// short preview, twice the default viewport, because a screenshot of an element
// that is larger than the page resizes the page too.
const chromiumPage = { width: 2000, height: 1440 };

// Chromium can stop drawing frames for good when its page changes size, and the
// main thread then waits forever, so no test timeout can end the file. Keep the
// page at one size. Vitest still gives the test iframe, whose window the tests
// see, the size that page.viewport() asks for.
// https://github.com/microsoft/playwright/issues/44939
function chromium(): BrowserProviderOption {
  const provider = playwright({
    launchOptions: { channel: "chromium" },
    contextOptions: { viewport: chromiumPage },
  });
  return {
    ...provider,
    providerFactory(project) {
      const instance = provider.providerFactory(project);
      // Replaces the command of the provider, which resizes the page. The name
      // is internal, so vitest-viewport.chrome.test.ts checks that this works.
      project.browser?.registerCommand(
        "__vitest_viewport",
        async (_, { width, height }) => {
          if (width <= chromiumPage.width && height <= chromiumPage.height) {
            return;
          }
          throw new Error(
            `The viewport ${width}x${height} is larger than the Chromium page. Increase chromiumPage in vitest.config.ts.`,
          );
        },
      );
      // The page can also stop for another reason. Only CI restarts it, because
      // a page that someone pauses in the debugger looks the same.
      if (isCI && instance instanceof PlaywrightBrowserProvider) {
        const openPage = instance.openPage.bind(instance);
        instance.openPage = async (sessionId, url, options) => {
          await openPage(sessionId, url, options);
          void watchFrames(instance.getPage(sessionId));
        };
      }
      return instance;
    },
  };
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
      provider: browser === "chromium" ? chromium() : playwright(),
    };
  });
}

function diagPlugin() {
  return {
    name: "diag",
    enforce: "pre" as const,
    configureServer(server: ViteDevServer) {
      const log = process.env.DIAG_LOG;
      if (!log) return;
      server.middlewares.use((req, res, next) => {
        const t = performance.now();
        let size = 0;
        const end = res.end.bind(res);
        res.end = ((chunk: any, ...rest: any[]) => {
          size = chunk?.length ?? 0;
          return (end as any)(chunk, ...rest);
        }) as any;
        res.on("finish", () =>
          appendFileSync(
            log,
            `${res.statusCode}\t${(performance.now() - t).toFixed(1)}\t${String(res.getHeader("cache-control") ?? "-")}\t${size}\t${req.url}\n`,
          ),
        );
        next();
      });
    },
  };
}

interface ServerModule {
  load: (context: PreviewLoadContext) => object | Promise<object>;
}

// Package tests run in Node, except the ones that need a DOM. Those name their
// browser as preview tests do, such as events.chrome.test.ts.
const domTests = "packages/*/src/**/{chrome,*.chrome}.test.{ts,tsx}";

function packageTests(framework: Framework) {
  return [
    `packages/ariakit-${framework}*/src/**/*test.{ts,tsx}`,
    `packages/*/src/**/*${framework}.test.{ts,tsx}`,
  ];
}

const setupFiles = ["./vitest.setup.ts"];

// Workers in one browser share its clipboard, even in separate contexts. Queue
// only tests that copy or paste. A closed page must give up its turn.
let clipboardReady = Promise.resolve();
const clipboardOwners = new Map<string, () => void>();
const emulatedMediaPages = new WeakSet<object>();
const photoRoutedContexts = new WeakSet<object>();

export default defineConfig({
  root: rootDir,
  test: {
    watch: false,
    // Match Playwright's CI worker count instead of Vitest's default of
    // availableParallelism() - 1, which leaves one core idle on 3- and 4-core
    // CI runners.
    maxWorkers: isCI ? "100%" : undefined,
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
            domTests,
            ...frameworks.flatMap(packageTests),
          ],
        },
      },
      {
        extends: true,
        test: {
          name: "dom",
          setupFiles,
          include: [domTests],
          browser: {
            enabled: true,
            headless: true,
            // These tests render nothing to look at.
            screenshotFailures: false,
            provider: chromium(),
            // The CI jobs of the preview projects select them by their engine
            // suffix, so this name doesn't have one.
            instances: [{ name: "dom", browser: "chromium" }],
          },
        },
      },
      ...frameworks.map((framework) => ({
        extends: true as const,
        plugins: frameworkPlugins(framework),
        test: {
          name: framework,
          environment: "node",
          // The Solid plugin inlines the packages that import Solid, but it
          // finds only the ones that the root package.json leads to. For the
          // others, Node would load a second copy of Solid.
          server: { deps: { inline: [/@solid-primitives/] } },
          setupFiles,
          include: packageTests(framework),
          exclude: [domTests],
        },
      })),
      ...frameworks.map((framework) => ({
        extends: true as const,
        define: {
          __ARIAKIT_CI_PHOTO_DIRS__: JSON.stringify(ciPhotoDirs),
          __ARIAKIT_CI_SERVER_PROP_DIRS__: JSON.stringify(ciServerPropDirs),
        },
        plugins: [
          diagPlugin(),
          ...frameworkPlugins(framework),
          missingPlusPlugin(srcDir),
          plusStylesPlugin(srcDir),
          tailwindcss(),
        ],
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
        optimizeDeps: {
          // Scan the lazy previews up front. A late dependency discovery
          // reloads the browser while its tests are running.
          entries: [`${previews}/index.${framework}.tsx`],
          // Match the WordPress dependency workaround in app/astro.config.ts.
          ...(process.env.DIAG_PREBUNDLE && framework === "react"
            ? {
                extensions: [".tsx"],
                include: [
                  "@ariakit/react",
                  ...Object.keys(
                    JSON.parse(
                      readFileSync(
                        join(
                          rootDir,
                          "packages/ariakit-react-components/package.json",
                        ),
                        "utf8",
                      ),
                    ).exports,
                  )
                    .filter((k) => k.split("/").length === 3)
                    .map((k) => `@ariakit/react-components${k.slice(1)}`),
                  ...["components"].flatMap((name) =>
                    Object.keys(
                      JSON.parse(
                        readFileSync(
                          join(
                            rootDir,
                            `packages/ariakit-${name}/package.json`,
                          ),
                          "utf8",
                        ),
                      ).exports,
                    )
                      .filter((k) => !k.endsWith(".json"))
                      .map((k) => `@ariakit/${name}${k.slice(1)}`),
                  ),
                  "@ariakit/react-utils",
                  "@ariakit/react-store",
                  "@ariakit/store",
                  "@ariakit/utils",
                ],
              }
            : { exclude: ["@ariakit/react"] }),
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
              emulateMedia: ({ page }, media) => {
                emulatedMediaPages.add(page);
                return page.emulateMedia(media);
              },
              async resetEmulatedMedia({ page }) {
                if (!emulatedMediaPages.has(page)) return;
                await page.emulateMedia({
                  colorScheme: "light",
                  reducedMotion: "no-preference",
                  forcedColors: "none",
                  contrast: "no-preference",
                });
                emulatedMediaPages.delete(page);
              },
              lowerCss: (_, css: string) => lowerCss(css),
              async routePhotos({ testPath, context }) {
                if (process.env.DIAG_NOROUTE) return;
                if (!testPath) throw new Error("Missing test path");
                if (photoRoutedContexts.has(context)) return;
                if (!hasPhotos(relative(srcDir, dirname(testPath)))) return;
                await routePhotos(context);
                photoRoutedContexts.add(context);
              },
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
