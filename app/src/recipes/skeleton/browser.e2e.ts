import { isPreviewHydrated } from "#app/lib/preview-hydration.ts";
import { withFramework } from "#app/test-utils/preview.ts";

// The previews that load data. Animations never finishes loading, and Static
// Shapes has no loading state.
const previews = [
  "",
  "paragraph-lines",
  "load-more",
  "form-controls",
  "reload-on-filter",
  "timing",
];

// The Timing preview shows its placeholders 150 ms after loading starts. The
// other previews show them right away.
const TIMING_DELAY = 150;

withFramework(import.meta.dirname, async ({ framework, id, test }) => {
  for (const name of previews) {
    const preview = name ? `${id}/${name}` : id;

    // https://github.com/ariakit/ariakit/issues/7996
    test(`shows the ${preview} placeholders while loading @visual`, async ({
      page,
      visual,
    }) => {
      // The paused clock keeps the request pending, so the capture always shows
      // the placeholders, no matter how fast the runner is. The clock keeps
      // running after install, and pauseAt can't move back in time.
      await page.clock.install();
      await page.clock.pauseAt(Date.now() + 1000);
      await page.goto(`/${framework}/previews/${preview}/`);
      await page.waitForFunction(isPreviewHydrated);
      await test.expect(page.getByRole("status")).toHaveText(/^Loading /);
      // The placeholders are hidden from assistive technologies, and only the
      // pending marker tells whether they are painted.
      const pending = page.locator("[data-pending]");
      if (name === "timing") {
        await test.expect(pending).not.toHaveCount(0);
        await page.clock.runFor(TIMING_DELAY);
      }
      // The paused clock has not run any timer in the other previews, so their
      // placeholders must already show on the first render.
      await test.expect(pending).toHaveCount(0);
      await test.expect(page.getByRole("status")).toHaveText(/^Loading /);
      // Screen readers can skip what changes inside a busy region, so the
      // status message must be outside it.
      const busy = page.locator("[aria-busy='true']");
      await test.expect(busy).toHaveCount(1);
      await test.expect(busy.getByRole("status")).toHaveCount(0);
      await visual({ item: `${preview}/loading`, framework });
    });
  }
});
