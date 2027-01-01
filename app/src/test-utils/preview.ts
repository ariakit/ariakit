import { resolve } from "node:path";
import { invariant } from "@ariakit/utils";
import type { Disposable, Locator, Page } from "@playwright/test";
import { errors } from "@playwright/test";
import { isNextjsPreviewId } from "#app/lib/nextjs.ts";
import { previewConfig } from "#app/lib/preview-config.ts";
import {
  getPreviewFrameworksSync,
  getPreviewIdFromDir,
  resolvePreviewRoots,
} from "#app/lib/preview-discovery.ts";
import { isPreviewHydrated } from "#app/lib/preview-hydration.ts";
import type { Framework } from "#app/lib/schemas.ts";
import { test } from "./fixtures.ts";
import { hasPhotos, routePhotos } from "./photos.ts";
import { waitForFonts } from "./visual.ts";

/** Whether the examples of the page at `url` have any photos. */
function hasPagePhotos(url: string) {
  const match = /\/(recipes|previews)\/([^?#]+?)\/?(?:[?#]|$)/.exec(url);
  if (!match) return false;
  const [, kind, id] = match;
  // The page of a recipe shows all of its examples.
  const examples = kind === "recipes" ? `${id}/**` : id;
  return hasPhotos(`{recipes,plus/recipes}/${examples}`);
}

const photoRoutes = new WeakMap<Page, Disposable>();

/**
 * Answers the photos of the page at `url` with a drawing, if its examples have
 * any. Otherwise, removes the route of an earlier page, because a route turns
 * off the HTTP cache, and a test can visit many pages.
 */
async function routePagePhotos(page: Page, url: string) {
  const route = photoRoutes.get(page);
  if (!hasPagePhotos(url)) {
    if (process.env.DIAG_KEEP_ROUTE) return;
    photoRoutes.delete(page);
    await route?.dispose();
    return;
  }
  if (route) return;
  photoRoutes.set(page, await routePhotos(page));
}

/**
 * Navigates to `url` and waits for it to be ready for a browser test. Waits for
 * the bounded `load` event rather than `networkidle`: under CI contention,
 * networkidle's unbounded "no requests for 500ms" wait can stall past the test
 * timeout. After `load`, still wait for network idle so late network work can
 * settle, but cap it so a stalled or chatty request degrades to a short wait
 * instead of consuming the test budget. Only the bounded settle timing out is
 * expected; rethrow real failures such as the page or context closing.
 *
 * The bounded load and network-idle steps are kept in sync with the helper in
 * `packages/ariakit-scripts/src/perf.ts`.
 */
export async function gotoAndSettle(page: Page, url: string) {
  await routePagePhotos(page, url);
  await page.goto(url, { waitUntil: "load" });
  await page
    .waitForLoadState("networkidle", { timeout: 5_000 })
    .catch((error) => {
      if (!(error instanceof errors.TimeoutError)) throw error;
    });
}

/**
 * Navigates to a generated Astro preview at `url` and waits until its example
 * hydrates and its fonts load. Use `gotoAndSettle` for Next.js previews and
 * JavaScript-disabled pages, which never mark hydration.
 */
export async function gotoAndHydrate(page: Page, url: string) {
  await routePagePhotos(page, url);
  // Generated Astro previews contain one eager client:load island. Its wrapper
  // marks the document from a mount effect after the example commits. That mark
  // replaces the network-idle wait, which costs a fixed 500ms quiet window in
  // each test.
  await page.goto(url, { waitUntil: "load" });
  await page.waitForFunction(isPreviewHydrated);
  // Some previews, such as those that render into a shadow root, start loading
  // the font only when they render text after hydration.
  await waitForFonts(page);
}

/**
 * Waits until the container shows and its Astro islands work. Astro removes the
 * ssr attribute once an island hydrates, and its controls ignore clicks before
 * that.
 */
export async function waitForIslands(container: Locator) {
  // Scripts can take long on a busy server, so these waits have no time limit
  // of their own, unlike an assertion. A hidden container can match nothing, so
  // the second wait alone would pass.
  await container.waitFor();
  const pending = container.locator("astro-island[ssr]").first();
  await pending.waitFor({ state: "detached" });
}

/**
 * Waits for animation frames in the page so effects can settle.
 *
 * Use sparingly. Prefer a retrying assertion against existing observable state.
 * When no such state exists, add a comment explaining why waiting for frames is
 * necessary.
 */
export function flushFrames(page: Page, frames = 2) {
  return page.evaluate(
    (frameCount) =>
      new Promise<void>((resolve) => {
        const tick = () => {
          if (frameCount-- <= 0) {
            resolve();
            return;
          }
          requestAnimationFrame(tick);
        };
        tick();
      }),
    frames,
  );
}

const SRC_DIR = resolve(import.meta.dirname, "..");
const previewRoots = resolvePreviewRoots({ ...previewConfig, srcDir: SRC_DIR });

interface WithFrameworkCallbackParams {
  id: string;
  test: typeof test;
  framework: Framework;
}

interface WithFrameworkOptions {
  deferVisualLoad?: boolean;
}

const previewUrls = new WeakMap<Page, string>();

// The annotation type of the example boxes that a test loads alone.
const EXAMPLE_ANNOTATION = "example";

/**
 * Test details that make `withFramework` load the isolated page of an Ariakit
 * UI sandbox, which renders only the example boxes with the given titles. The
 * other boxes hold their grid cells empty, so the page loads much faster. Pass
 * every box that the test reads, because a missing box is not on the page.
 *
 * Only the React previews of `ariakit-ui-*` sandboxes have an isolated page.
 * Its boxes mount after hydration, with no server markup, so a test of server
 * rendering or of a page without JavaScript must load the full page. Tests
 * tagged `@visual` in `withDeferredVisualLoad` ignore these details and pass
 * their titles to `forEachColorSchemeOf` instead.
 * @example
 * test("selects a tab", examples("Folder tabs"), async ({ page }) => {
 *   await page.getByRole("tab", { name: "Inbox" }).click();
 * });
 */
export function examples(...titles: string[]) {
  return {
    annotation: titles.map((description) => ({
      type: EXAMPLE_ANNOTATION,
      description,
    })),
  };
}

/**
 * The URL of the isolated page of a preview, which renders only the example
 * boxes with the given titles.
 */
export function getIsolatedPreviewUrl(url: string, titles: string[]) {
  const params = new URLSearchParams(titles.map((title) => ["example", title]));
  return `${url}isolated/?${params}`;
}

/** The preview URL of a test that deferred its first load. */
export function getPreviewUrl(page: Page) {
  const url = previewUrls.get(page);
  invariant(url, "The test must run in withDeferredVisualLoad");
  return url;
}

/**
 * Runs `withFramework`, but leaves the page blank before the tests tagged
 * `@visual`, which load the preview themselves through `getPreviewUrl`. A page
 * load is the largest cost of a capture test, so a load before theirs would be
 * wasted.
 */
export function withDeferredVisualLoad(
  dirname: string,
  callback: (params: WithFrameworkCallbackParams) => Promise<void>,
) {
  withFramework(dirname, callback, { deferVisualLoad: true });
}

export function withFramework(
  dirname: string,
  callback: (params: WithFrameworkCallbackParams) => Promise<void>,
  { deferVisualLoad = false }: WithFrameworkOptions = {},
) {
  const id = getPreviewIdFromDir(previewRoots, resolve(dirname));
  if (!id) {
    throw new Error(`Cannot parse preview id from ${dirname}`);
  }
  const isNextjs = isNextjsPreviewId(id);
  const frameworkNames: readonly Framework[] = isNextjs
    ? ["react"]
    : getPreviewFrameworksSync(dirname);
  for (const framework of frameworkNames) {
    test.describe(framework, { tag: `@${framework}` }, () => {
      test.beforeEach(async ({ page, javaScriptEnabled }, testInfo) => {
        const previewUrl = `/${framework}/previews/${id}/`;
        if (deferVisualLoad && testInfo.tags.includes("@visual")) {
          previewUrls.set(page, previewUrl);
          return;
        }
        const titles = testInfo.annotations.flatMap((annotation) =>
          annotation.type === EXAMPLE_ANNOTATION && annotation.description
            ? [annotation.description]
            : [],
        );
        const url = titles.length
          ? getIsolatedPreviewUrl(previewUrl, titles)
          : previewUrl;
        // Next.js previews contain no Astro island that marks hydration and
        // prefetch routes after load, and JavaScript-disabled previews never
        // hydrate, so network idle remains their settle signal.
        if (isNextjs || !javaScriptEnabled) {
          await gotoAndSettle(page, url);
        } else {
          await gotoAndHydrate(page, url);
        }
        // A title that matches no box leaves its grid cell empty, and a test
        // that finds nothing in that box, such as a loop over its tabs, could
        // pass with no checks.
        for (const title of titles) {
          await test
            .expect(page.getByRole("article", { name: title, exact: true }))
            .toHaveCount(1);
        }
      });
      return callback({ id, framework, test });
    });
  }
}
