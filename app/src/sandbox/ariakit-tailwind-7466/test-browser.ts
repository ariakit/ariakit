import { expect } from "@playwright/test";
import { withFramework } from "#app/test-utils/preview.ts";

withFramework(import.meta.dirname, async ({ test, query }) => {
  const groupTitles = [
    "Applied",
    "Border 1",
    "Border 2",
    "Border 4",
    "Border 8",
    "Border 3",
    "Ring 2",
    "Fractional ring",
    "Adaptive 2",
    "RTL",
    "Vertical",
    "Vertical ring",
    "No edge",
    "Shadow without edge",
  ];

  // Each run takes about 10 s. These two cover each scheme and each contrast
  // once, and the visual tests below cover the other combinations.
  for (const [colorScheme, contrast] of [
    ["light", "no-preference"],
    ["dark", "more"],
  ] as const) {
    test.describe(() => {
      // Firefox applies prefers-contrast stylesheet rules only on the next
      // navigation, so the media must be set before beforeEach navigates.
      // https://github.com/ariakit/ariakit/issues/8079
      test.use({ colorScheme, contrast });

      // https://github.com/ariakit/ariakit/issues/7466
      test(`groups keep their geometry through hover (${colorScheme}, ${contrast})`, async ({
        page,
        q,
      }) => {
        // One test covers 42 hovers, which takes about 25s in Firefox, so the
        // default 30s timeout leaves too little headroom on slower runners.
        test.slow();
        for (const title of groupTitles) {
          await test.step(title, async () => {
            const group = query(q.group(title));
            // Move the pointer away so the previous group's hover cannot affect
            // this one.
            await page.mouse.move(0, 0);
            for (const label of ["Day", "Week", "Month"]) {
              const item = group.button(label);
              await item.scrollIntoViewIfNeeded();
              const geometry = () =>
                item.evaluate((element) => {
                  const box = element.getBoundingClientRect();
                  return {
                    x: box.x + window.scrollX,
                    y: box.y + window.scrollY,
                    width: box.width,
                    height: box.height,
                  };
                });
              const before = await geometry();
              await item.hover();
              await expect.soft(item).toHaveCSS("z-index", "1");
              expect.soft(await geometry()).toEqual(before);
            }
          });
        }
      });
    });
  }

  // Hovering the middle item checks both shared edges. Sample the paint
  // variants here; the full matrix above checks geometry and stacking.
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
      // Set the media before navigation for the same Firefox reason as above.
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
  test("joins fractional outside rings", async ({ q }) => {
    const group = query(q.group("Fractional ring"));
    const day = group.button("Day");
    const week = group.button("Week");
    await expect(day).toBeVisible();
    const end = await day.evaluate(
      (element) => element.getBoundingClientRect().right,
    );
    const start = await week.evaluate(
      (element) => element.getBoundingClientRect().left,
    );
    expect(start - end).toBe(0.5);
    await expect(week).toHaveCSS("box-shadow", /0px 0px 0px 0\.5px/);
  });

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
