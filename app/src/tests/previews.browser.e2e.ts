import { expect } from "@playwright/test";
import { isFramework } from "#app/lib/framework.ts";
import { isNextjsPreviewId } from "#app/lib/nextjs.ts";
import { test } from "#app/test-utils/fixtures.ts";
import { routePhotos } from "#app/test-utils/photos.ts";
import {
  flushFrames,
  gotoAndHydrate,
  gotoAndSettle,
} from "#app/test-utils/preview.ts";
import { viewports } from "#app/test-utils/visual.ts";

// Keep discovery independent of the server and worker count. Twelve batches
// divide evenly across the three Safari workers or four Linux workers in CI.
const BATCH_COUNT = 12;
const TIMEOUT_PER_STEP = 20_000;

// Loading regions and skeleton placeholders finish on their own timers, and the
// placeholders keep the size of the content, so the stable clip wait in
// visual() can't tell them apart.
// https://github.com/ariakit/ariakit/issues/7996
const LOADING_SELECTOR = [
  "[aria-busy='true']",
  // Parts in the 150 ms before a skeleton shows them, including in previews
  // without a loading region.
  "[data-pending]",
  // A skeleton can keep its placeholders for 200 ms after its region loads.
  // Only the animation classes mark that state, so a root with $animate={false}
  // is not covered. The region scope skips previews that never finish loading.
  ":is([aria-busy], [aria-busy] *):is(.ui-skeleton--animate-shimmer, .ui-skeleton.animate-pulse)",
].join(", ");

// Covers the slowest simulated request (1.8 s).
const LOADING_TIMEOUT = 10_000;

// Hides content that changes between runs, such as measured durations. The
// elements keep their space, and visual() doesn't reload the page.
const HIDDEN_CONTENT = new Map([["skeleton/timing", "dd"]]);

// Waits for the end state of content that advances on its own timer without a
// loading state. visual() captures every variant from the same page load, so
// each one would otherwise show the step that the timer reached.
const SETTLED_CONTENT = new Map([
  // Finishes one of five tasks every 1.5 s.
  ["list/task-progress", 'role=heading[name="Your app is live"]'],
]);

// Covers the 7.5 s that the slowest settled content takes.
const SETTLED_TIMEOUT = 15_000;

async function getPreviewPaths(baseURL: string) {
  const resPreviews = await fetch(new URL("/previews", baseURL));
  if (!resPreviews.ok) {
    throw new Error(`Failed to fetch previews: ${resPreviews.status}`);
  }
  return (await resPreviews.json()) as string[];
}

test.describe.configure({ retries: 0 });

test.beforeEach(() => {
  test.skip(!process.env.VISUAL_TEST);
});

for (let batch = 0; batch < BATCH_COUNT; batch++) {
  test(`previews @visual batch ${batch + 1}`, async ({
    page,
    baseURL,
    visual,
  }) => {
    if (!baseURL) {
      throw new Error("Missing baseURL");
    }
    // Each test fetches its own index, so sort it before assigning paths.
    const paths = (await getPreviewPaths(baseURL))
      .sort()
      .filter((_, index) => index % BATCH_COUNT === batch);
    test.setTimeout(
      paths.length * TIMEOUT_PER_STEP + SETTLED_CONTENT.size * SETTLED_TIMEOUT,
    );

    await routePhotos(page);

    for (const path of paths) {
      const id = path.replace(/^\/+/, "");
      const preview = /^([^/]+)\/previews\/(.+?)\/?$/.exec(id);
      const framework = preview?.[1];
      const previewId = preview?.[2];
      if (!isFramework(framework) || !previewId) {
        throw new Error(`Unexpected preview path: ${path}`);
      }
      const settledContent = SETTLED_CONTENT.get(previewId);
      await test.step(
        path,
        async () => {
          // The load event can come before the example hydrates. Until then,
          // the page shows the server markup, without the state that only the
          // client knows, such as the current section of a table of contents.
          if (isNextjsPreviewId(previewId)) {
            await gotoAndSettle(page, path);
          } else {
            await gotoAndHydrate(page, path);
          }
          // Some examples measure themselves on the first frame after they
          // hydrate and again on the second one, after the first result
          // renders, and nothing on the page tells when they finish. The third
          // frame starts after both.
          await flushFrames(page, 3);
          await expect(page.locator(LOADING_SELECTOR)).toHaveCount(0, {
            timeout: LOADING_TIMEOUT,
          });
          if (settledContent) {
            await expect(page.locator(settledContent)).toBeVisible({
              timeout: SETTLED_TIMEOUT,
            });
          }
          const hiddenContent = HIDDEN_CONTENT.get(previewId);
          if (hiddenContent) {
            await page.addStyleTag({
              content: `${hiddenContent} { visibility: hidden !important; }`,
            });
          }
          await visual({
            item: `previews/${previewId}`,
            framework,
            viewports,
          });
        },
        {
          timeout: settledContent
            ? TIMEOUT_PER_STEP + SETTLED_TIMEOUT
            : TIMEOUT_PER_STEP,
        },
      );
    }
  });
}
