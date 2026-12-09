import { withFramework } from "#app/test-utils/preview.ts";

const LONG_TITLE =
  "Quarterly planning: goals, owners, and open questions for the team";

withFramework(import.meta.dirname, async ({ test }) => {
  test("fades the end of a title only while the label cuts it off", async ({
    q,
  }) => {
    const longLabel = q.text(LONG_TITLE);
    const shortLabel = q.text("Inbox");
    await test.expect(longLabel).toHaveCSS("text-overflow", "clip");
    await test.expect(longLabel).toHaveCSS("mask-image", /linear-gradient/);
    // A fade on text that fits would hide its last letters.
    await test.expect(shortLabel).toHaveCSS("mask-image", "none");
    // The resize handle is native, so the test sets the width that dragging the
    // handle sets.
    await q.region("Open tabs").evaluate((element) => {
      element.style.width = "60rem";
    });
    await test.expect(longLabel).toHaveCSS("mask-image", "none");
  });

  test("fades no more of a title than the label cuts off", async ({ q }) => {
    const region = q.region("Open tabs");
    const label = q.text(LONG_TITLE);
    const getOverflow = () =>
      label.evaluate((element) => element.scrollWidth - element.clientWidth);
    const overflow = await getOverflow();
    // The resize handle is native, so the test sets the width that dragging the
    // handle sets: one where the label cuts off only a few pixels.
    await region.evaluate((element, overflow) => {
      const width = element.getBoundingClientRect().width;
      element.style.width = `${width + overflow - 4}px`;
    }, overflow);
    await test.expect.poll(getOverflow).toBeLessThan(8);
    const smallOverflow = await getOverflow();
    test.expect(smallOverflow).toBeGreaterThan(0);
    // The usual fade is two letters wide, which would hide letters that show.
    // Browsers write the end of the fade in either order.
    await test
      .expect(label)
      .toHaveCSS(
        "mask-image",
        new RegExp(
          `calc\\(100% - ${smallOverflow}px\\)|calc\\(-${smallOverflow}px \\+ 100%\\)`,
        ),
      );
  });

  test("still shows the full title in a tooltip while it is cut off", async ({
    q,
  }) => {
    await q.button(LONG_TITLE).focus();
    await test.expect(q.tooltip(LONG_TITLE)).toBeVisible();
  });
});
