import type { Page } from "@playwright/test";
import {
  captureInView,
  expectMedia,
  forEachColorScheme,
  withCaptures,
} from "#app/test-utils/ariakit-ui.ts";

// The tables of contents at rest, in two tests. Without a previous capture,
// each capture takes a second equal one, and all of them in one test exceed the
// budget in Safari.
// https://github.com/ariakit/ariakit/issues/8195
const restingTocs = {
  "shows the guide looks at rest": {
    "five-levels": "Five levels",
    "five-levels-diagonal": "Five levels, diagonal",
    "straight-rail": "Straight rail",
    "indent-only": "Indent only",
    "wide-bar": "Wide bar",
  },
  "shows the link styles, the chapters, and right to left at rest": {
    "bold-current-link": "Bold current link",
    "wide-item-padding": "Wide item padding",
    "twelve-chapters": "Twelve chapters",
    "marked-parents": "Marked parents",
    "right-to-left": "Right to left",
    "right-to-left-diagonal": "Right to left, diagonal",
  },
};

// Puts a heading where a click on its link would, at the scroll padding.
async function scrollToHeading(page: Page, id: string) {
  await page.evaluate((id) => {
    document.getElementById(id)?.scrollIntoView({ block: "start" });
  }, id);
}

withCaptures(import.meta.dirname, async ({ id, test }) => {
  // A change to the look of the tables of contents also misses the previous
  // captures. Safari then takes up to about 16 seconds for each capture, and a
  // test in this file takes up to 12 captures.
  test.describe.configure({ timeout: 240_000 });

  for (const [title, tocs] of Object.entries(restingTocs)) {
    test(`${title} @visual`, async ({ page, visual }) => {
      await forEachColorScheme(page, async (colorScheme) => {
        // A row deeper than the third level is current, so its parents are
        // marked, chapter rows have no visible section, and the right to left
        // rows end the article.
        await scrollToHeading(page, "deep-pnpm");
        const nav = page.getByRole("navigation", {
          name: "Five levels",
          exact: true,
        });
        await test
          .expect(nav.getByRole("link", { name: "With pnpm", exact: true }))
          .toHaveAttribute("aria-current", "location");
        // The tables of contents wrap below the viewport. The headings scroll
        // in their own box, so the window scroll that centers each capture
        // keeps the current heading and the rows on screen.
        for (const [item, name] of Object.entries(tocs)) {
          await captureInView({
            visual,
            box: page.getByRole("navigation", { name, exact: true }),
            colorScheme,
            item: `${id}/${item}`,
          });
        }
      });
    });
  }

  test("highlights a two-digit marker unless highlights are off @visual", async ({
    page,
    visual,
  }) => {
    await forEachColorScheme(page, async (colorScheme) => {
      await scrollToHeading(page, "chapter-10");
      const nav = page.getByRole("navigation", {
        name: "Twelve chapters",
        exact: true,
      });
      await test
        .expect(nav.getByRole("link", { name: "Chapter 10", exact: true }))
        .toHaveAttribute("aria-current", "location");
      await captureInView({
        visual,
        box: nav,
        colorScheme,
        item: `${id}/twelve-chapters-lit`,
      });
      // Without a highlight, the markers sit over the bar.
      const plain = page.getByRole("navigation", {
        name: "Numbers over the bar",
        exact: true,
      });
      await test
        .expect(plain.getByRole("link", { name: "Chapter 10", exact: true }))
        .toHaveAttribute("aria-current", "location");
      await captureInView({
        visual,
        box: plain,
        colorScheme,
        item: `${id}/numbers-over-bar`,
      });
      // With a ring, the bar runs through the marker.
      const ringed = page.getByRole("navigation", {
        name: "Ringed chapters",
        exact: true,
      });
      await test
        .expect(ringed.getByRole("link", { name: "Chapter 10", exact: true }))
        .toHaveAttribute("aria-current", "location");
      await captureInView({
        visual,
        box: ringed,
        colorScheme,
        item: `${id}/ringed-chapters-lit`,
      });
      // The ring takes the width of a bar wider than the marker gap, which
      // widens the gap to keep the ring off the number.
      const wide = page.getByRole("navigation", {
        name: "Wide bar chapters",
        exact: true,
      });
      await test
        .expect(wide.getByRole("link", { name: "Chapter 10", exact: true }))
        .toHaveAttribute("aria-current", "location");
      await captureInView({
        visual,
        box: wide,
        colorScheme,
        item: `${id}/wide-bar-chapters-lit`,
      });
    });
  });

  test("keeps the guide, the bar, the rings, and the current row in forced colors @visual", async ({
    page,
    visual,
  }) => {
    // The emulation lasts across the reloads of each color scheme.
    await page.emulateMedia({ forcedColors: "active" });
    await forEachColorScheme(page, async (colorScheme) => {
      await expectMedia(page, "(forced-colors: active)");
      await scrollToHeading(page, "rtl-usage");
      const nav = page.getByRole("navigation", {
        name: "Right to left",
        exact: true,
      });
      await test
        .expect(nav.getByRole("link", { name: "الاستخدام", exact: true }))
        .toHaveAttribute("aria-current", "location");
      await captureInView({
        visual,
        box: nav,
        colorScheme,
        item: `${id}/right-to-left-forced-colors`,
      });
      await scrollToHeading(page, "chapter-10");
      const ringed = page.getByRole("navigation", {
        name: "Ringed chapters",
        exact: true,
      });
      await test
        .expect(ringed.getByRole("link", { name: "Chapter 10", exact: true }))
        .toHaveAttribute("aria-current", "location");
      await captureInView({
        visual,
        box: ringed,
        colorScheme,
        item: `${id}/ringed-chapters-forced-colors`,
      });
    });
  });
});
