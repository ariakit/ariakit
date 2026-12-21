import type { Locator } from "@playwright/test";
import {
  captureInView,
  forEachColorSchemeOf,
  withCaptures,
} from "#app/test-utils/ariakit-ui.ts";

// The row buttons show through scroll-driven animations, which the Firefox
// build of Playwright supports only from version 159, so the captures of the
// buttons run only in Chrome and Safari, where they started.

async function scrollTo(viewport: Locator, left: number) {
  await viewport.evaluate((node, value) => {
    node.scrollTo({ left: value, behavior: "instant" });
  }, left);
}

withCaptures(import.meta.dirname, async ({ test }) => {
  test("fades both ends of a scrolled row behind its buttons @visual", async ({
    page,
    visual,
  }) => {
    await forEachColorSchemeOf(
      page,
      ["Filter row", "Right to left row"],
      async (colorScheme) => {
        for (const name of ["Filter row", "Right to left row"]) {
          const box = page.getByRole("article", { name, exact: true });
          const viewport = box.getByRole("toolbar");
          await scrollTo(viewport, 150 * (name === "Filter row" ? 1 : -1));
          await test
            .expect(
              box.getByRole("button", { name: "Scroll backward", exact: true }),
            )
            .toBeVisible();
        }
        for (const name of ["Filter row", "Right to left row"]) {
          await captureInView({
            visual,
            box: page.getByRole("article", { name, exact: true }),
            colorScheme,
            item: `ariakit-ui-carousel/scrolled-${name === "Filter row" ? "row" : "rtl-row"}`,
          });
        }
      },
    );
  });
});
