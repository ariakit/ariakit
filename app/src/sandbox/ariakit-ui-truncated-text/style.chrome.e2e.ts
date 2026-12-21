import { getHiddenText } from "#app/test-utils/marquee.ts";
import { withFramework } from "#app/test-utils/preview.ts";
import { totalStyleRecalculation } from "#app/test-utils/style.ts";

const CONTRACTS_NAME = "Signed contracts waiting for approval";

withFramework(import.meta.dirname, async ({ test }) => {
  // The compositor moves the text. An animation of a property that it can't
  // animate, such as a custom property, restyles the label on each frame.
  test("doesn't restyle on each frame while a marquee without a fade moves the text", async ({
    page,
  }) => {
    const button = page.getByRole("button", {
      name: CONTRACTS_NAME,
      exact: true,
    });
    const text = button.getByText(CONTRACTS_NAME, { exact: true });
    // Another label has an animation that never ends and restyles on frames
    // that have nothing to do with this text.
    await page.evaluate(() => {
      for (const animation of document.getAnimations()) {
        animation.cancel();
      }
    });
    // Ariakit resets hover intent on scroll, so the anchor must be in view
    // before the pointer moves over it.
    await button.scrollIntoViewIfNeeded();
    await button.hover();
    await test.expect
      .poll(async () => (await getHiddenText(text)).start)
      .toBeGreaterThan(0);
    // Measuring the text restyles it, so the trace waits for its animations.
    const count = await totalStyleRecalculation(page, () =>
      text.evaluate(async (element) => {
        const animations = element.getAnimations();
        await Promise.all(animations.map((animation) => animation.finished));
      }),
    );
    test.expect(Math.abs((await getHiddenText(text)).end)).toBeLessThan(1);
    // The start and the end of the move restyle about 10 elements. A restyle on
    // each frame updates many more, as the rest of the move takes over a
    // second.
    test.expect(count).toBeLessThan(20);
  });
});
