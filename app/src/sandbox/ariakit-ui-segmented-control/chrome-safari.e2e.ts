import type { Page } from "@playwright/test";
import { slugify } from "#app/lib/string.ts";
import {
  captureInView,
  forEachColorSchemeOf,
  withCaptures,
} from "#app/test-utils/ariakit-ui.ts";

// The scroll buttons show through scroll-driven animations, which the Firefox
// build of Playwright supports only from version 159, so the captures of the
// buttons run only in Chrome and Safari, like those of the other carousels.

const examples = [
  {
    title: "Narrow",
    getGroup: (page: Page) =>
      page.getByRole("radiogroup", { name: "Narrow", exact: true }),
    buttons: ["Scroll backward", "Scroll forward"],
  },
  {
    title: "Narrow tabs",
    getGroup: (page: Page) =>
      page.getByRole("tablist", { name: "Narrow period", exact: true }),
    buttons: ["Previous tabs", "Next tabs"],
  },
  {
    title: "Narrow buttons",
    getGroup: (page: Page) =>
      page.getByRole("group", { name: "Narrow pages", exact: true }),
    buttons: ["Scroll backward", "Scroll forward"],
  },
  {
    title: "Narrow navigation",
    getGroup: (page: Page) =>
      page.getByRole("navigation", { name: "Narrow range", exact: true }),
    buttons: ["Scroll backward", "Scroll forward"],
  },
];

const titles = examples.map((example) => example.title);

withCaptures(import.meta.dirname, async ({ test }) => {
  // The root paints the surface of each group, so the surface stays whole while
  // the segments fade behind both scroll buttons.
  // https://github.com/ariakit/ariakit/issues/8325
  // https://github.com/ariakit/ariakit/issues/8326
  // https://github.com/ariakit/ariakit/issues/8327
  test("fades scrolled groups behind their buttons @visual", async ({
    page,
    visual,
  }) => {
    await forEachColorSchemeOf(page, titles, async (colorScheme) => {
      for (const { title, getGroup, buttons } of examples) {
        const box = page.getByRole("article", { name: title, exact: true });
        await getGroup(page).evaluate((node) => {
          node.scrollTo({ left: 24, behavior: "instant" });
        });
        for (const button of buttons) {
          await test
            .expect(box.getByRole("button", { name: button, exact: true }))
            .toBeVisible();
        }
      }
      for (const title of titles) {
        await captureInView({
          visual,
          box: page.getByRole("article", { name: title, exact: true }),
          colorScheme,
          item: `ariakit-ui-segmented-control/scrolled-${slugify(title)}`,
        });
      }
    });
  });
});
