import { flushFrames, withFramework } from "#app/test-utils/preview.ts";
import {
  largestStyleRecalculation,
  measureOnPageLoads,
} from "#app/test-utils/style.ts";

interface BarTravelRestyles {
  largest: number;
  limit: number;
}

function isContained({ largest, limit }: BarTravelRestyles) {
  return largest < limit;
}

withFramework(import.meta.dirname, async ({ query, test }) => {
  test.describe("portal container", () => {
    test.beforeEach(async ({ page }) => {
      // Size containers move style work into layout, where Chrome omits the
      // element count. Remove that boundary and motion for this count-only
      // probe.
      await page.addStyleTag({
        content:
          "* { container-type: normal !important; transition: none !important; }",
      });
      // The probe stylesheet must finish its own invalidation before tracing.
      await flushFrames(page);
    });

    // https://github.com/ariakit/ariakit/issues/7806
    test("keeps unrelated styles cached when a portal container is removed", async ({
      page,
      q,
    }) => {
      // A hidden container isolates the body-child mutation made by a portal
      // from the tooltip's own focus, layout, and animation work.
      await page.evaluate(() => {
        const container = document.createElement("div");
        container.id = "portal-style-probe";
        container.hidden = true;
        document.body.insertBefore(container, document.body.lastElementChild);
      });
      // The insertion must finish its invalidation before measuring removal.
      await flushFrames(page);
      const count = await largestStyleRecalculation(page, () =>
        page.evaluate(() =>
          document.getElementById("portal-style-probe")?.remove(),
        ),
      );
      await test.expect(q.navigation("Documentation sections")).toBeVisible();
      test.expect(count).toBeLessThan((await page.locator("*").count()) / 2);
    });
  });

  test("restyles only the navigation and its direct children while the bar travels", async ({
    page,
  }) => {
    const { largest, limit } = await measureOnPageLoads(
      page,
      isContained,
      async ({ page, q }) => {
        // Size containers move style work into layout, where Chrome omits the
        // element count, so this probe removes that boundary. The travel needs
        // its transition, and a slower one keeps its end inside the trace.
        await page.addStyleTag({
          content:
            "* { container-type: normal !important; } :root { --glider-duration: 1s; }",
        });
        // The probe stylesheet must finish its own invalidation before the
        // click.
        await flushFrames(page);
        const nav = q.navigation("Bar on the guide line");
        // Quickstart is the last link, in the second section.
        const link = query(nav).link("Quickstart").last();
        await link.click();
        await test.expect(link).toHaveAttribute("aria-current", "page");
        await test.expect(nav).toHaveAttribute("data-bar-traveling");
        // The click restyles the links whose current state changed. Past the
        // frame that applies it, the travel only moves the bar and then removes
        // its values from the navigation.
        await flushFrames(page);
        const largest = await largestStyleRecalculation(page, async () => {
          // The end of the travel must fall inside the trace.
          test
            .expect(await nav.getAttribute("data-bar-traveling"))
            .not.toBeNull();
          await test.expect(nav).not.toHaveAttribute("data-bar-traveling");
        });
        const limit = (await nav.locator("*").count()) / 2;
        return { largest, limit };
      },
    );
    test.expect(largest).toBeLessThan(limit);
  });
});
