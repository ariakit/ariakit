import { expect } from "@playwright/test";
import { withFramework } from "#app/test-utils/preview.ts";

withFramework(import.meta.dirname, async ({ test, query }) => {
  // Hover the middle item to check both shared edges.
  for (const [key, title, colorScheme, contrast] of [
    ["applied-light", "Applied", "light", "no-preference"],
    ["border-dark", "Border 2", "dark", "no-preference"],
    ["border-light-contrast", "Border 2", "light", "more"],
    ["border-dark-contrast", "Border 2", "dark", "more"],
    ["ring-light", "Ring 2", "light", "no-preference"],
    ["fractional-ring-dark", "Fractional ring", "dark", "no-preference"],
    ["vertical-ring-light", "Vertical ring", "light", "no-preference"],
    ["rtl-light", "RTL", "light", "no-preference"],
  ] as const) {
    test.describe(() => {
      // Firefox applies contrast rules on the next navigation.
      // https://github.com/ariakit/ariakit/issues/8079
      test.use({ colorScheme, contrast });

      // https://github.com/ariakit/ariakit/issues/7466
      test(`${title} joins edges through hover (${colorScheme}, ${contrast}) @visual`, async ({
        q,
        visual,
      }) => {
        const week = query(q.group(title)).button("Week");
        await week.scrollIntoViewIfNeeded();
        await week.hover();
        await expect(week).toHaveCSS("z-index", "1");
        await visual({
          item: `ariakit-tailwind-7466/${key}-week-hover`,
          element: q.group(title),
          styles: {},
        });
      });
    });
  }

  // https://github.com/ariakit/ariakit/issues/7466
  test("later active items own boundaries shared by two active items @visual", async ({
    q,
    visual,
  }) => {
    const group = query(q.group("Border 2"));
    const day = group.button("Day");
    const week = group.button("Week");
    await day.click();
    await week.click();
    await expect(day).toHaveAttribute("aria-pressed", "true");
    await expect(week).toHaveAttribute("aria-pressed", "true");
    await day.hover();
    await expect(day).toHaveCSS("z-index", "1");
    await expect(week).toHaveCSS("z-index", "1");
    await visual({
      item: "ariakit-tailwind-7466/selected-active-edges",
      element: q.group("Border 2"),
      styles: {},
    });
    await week.click();
    await day.hover();
    await expect(week).toHaveCSS("z-index", "0");
  });

  // https://github.com/ariakit/ariakit/issues/7466
  test("allows explicit focus stacking above an active neighbor @visual", async ({
    page,
    q,
    visual,
  }) => {
    const group = query(q.group("Focus priority"));
    const week = group.button("Week");
    const month = group.button("Month");
    await page.keyboard.press("Tab");
    await week.focus();
    await expect(week).toBeFocused();
    await expect(week).toHaveCSS("z-index", "10");
    await expect(month).toHaveCSS("z-index", "1");
    await visual({
      item: "ariakit-tailwind-7466/focus-priority",
      element: q.group("Focus priority"),
      styles: {},
    });
  });

  // A pressed item of level 2 keeps the edge that it shares with a hovered
  // neighbor of level 1, which would win a tie as the later item.
  test("keeps the edges of a higher level next to a hovered neighbor @visual", async ({
    q,
    visual,
  }) => {
    const group = query(q.group("Active levels"));
    const week = group.button("Week");
    const month = group.button("Month");
    await month.scrollIntoViewIfNeeded();
    await month.hover();
    await expect(month).toHaveCSS("z-index", "1");
    await expect(week).toHaveCSS("z-index", "2");
    await visual({
      item: "ariakit-tailwind-7466/active-levels",
      element: q.group("Active levels"),
      styles: {},
    });
  });
});
