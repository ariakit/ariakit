import {
  captureInView,
  forEachColorSchemeOf,
  withCaptures,
} from "#app/test-utils/ariakit-ui.ts";

// The strip fades and buttons show through scroll-driven animations, which the
// Firefox build of Playwright supports only from version 159, so the captures
// of scrolled strips run only in Chrome and Safari, where they started.

withCaptures(import.meta.dirname, async ({ test }) => {
  // A scrolled strip fades its tabs behind both scroll buttons, and the panel
  // keeps its round corners, which the fades keep clear. The start corner,
  // square under the selected first tab at rest, opens as that tab fades out.
  test("fades a scrolled strip behind its buttons @visual @visual-safari", async ({
    page,
    visual,
  }) => {
    await forEachColorSchemeOf(
      page,
      ["Overflowing strip"],
      async (colorScheme) => {
        const box = page.getByRole("article", { name: "Overflowing strip" });
        const list = box.getByRole("tablist", { name: "Overflowing strip" });
        await list.evaluate((node) => {
          node.scrollTo({ left: 120, behavior: "instant" });
        });
        await test
          .expect(box.getByRole("button", { name: "Previous tabs" }))
          .toBeVisible();
        await test
          .expect(box.getByRole("button", { name: "Next tabs" }))
          .toBeVisible();
        await captureInView({
          visual,
          box,
          colorScheme,
          item: "ariakit-ui-tabs/scrolled-strip",
        });
      },
    );
  });

  // Without buttons, as on a touch screen, the fade still keeps the start of
  // the strip clear of the round panel corner, so the selected tab fades out
  // before it reaches the corner.
  test("keeps a strip without buttons clear of the panel corners @visual @visual-safari", async ({
    page,
    visual,
  }) => {
    const title = "Overflowing strip without buttons";
    await forEachColorSchemeOf(page, [title], async (colorScheme) => {
      const box = page.getByRole("article", { name: title });
      const list = box.getByRole("tablist", { name: title });
      await test
        .expect(box.getByRole("button", { name: "Previous tabs" }))
        .toHaveCount(0);
      // Scroll the start of the selected tab just past the start of the strip,
      // over the panel corner.
      await list.evaluate((node) => {
        const tab = node.querySelector("[aria-selected='true']");
        if (!tab) return;
        const offset =
          tab.getBoundingClientRect().left - node.getBoundingClientRect().left;
        node.scrollBy({ left: offset - 4, behavior: "instant" });
      });
      await test.expect
        .poll(() =>
          list.evaluate((node) => {
            const tab = node.querySelector("[aria-selected='true']");
            if (!tab) return Number.POSITIVE_INFINITY;
            return Math.abs(
              tab.getBoundingClientRect().left -
                node.getBoundingClientRect().left -
                4,
            );
          }),
        )
        .toBeLessThanOrEqual(1);
      await captureInView({
        visual,
        box,
        colorScheme,
        item: "ariakit-ui-tabs/scrolled-strip-without-buttons",
      });
    });
  });
});
