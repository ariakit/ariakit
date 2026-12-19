import { getHiddenText } from "#app/test-utils/marquee.ts";
import { withFramework } from "#app/test-utils/preview.ts";
import { totalStyleRecalculation } from "#app/test-utils/style.ts";

const CONTRACTS_NAME = "Signed contracts waiting for approval";

withFramework(import.meta.dirname, async ({ query, test }) => {
  // The compositor moves the text. An animation of a property that it can't
  // animate, such as a custom property, restyles the label on each frame.
  test("doesn't restyle on each frame while a marquee without a fade moves the text", async ({
    page,
    q,
  }) => {
    const button = q.button(CONTRACTS_NAME);
    const text = query(button).text(CONTRACTS_NAME);
    // Ariakit resets hover intent on scroll, so the anchor must be in view
    // before the pointer moves over it.
    await button.scrollIntoViewIfNeeded();
    await button.hover();
    await test.expect
      .poll(async () => (await getHiddenText(text)).start)
      .toBeGreaterThan(0);
    // Measuring the text restyles it, so the trace waits for the animations.
    const count = await totalStyleRecalculation(page, () =>
      page.evaluate(async () => {
        const animations = document.getAnimations();
        await Promise.all(animations.map((animation) => animation.finished));
      }),
    );
    test.expect(Math.abs((await getHiddenText(text)).end)).toBeLessThan(1);
    // The rest of the move takes more than a second, which is many more frames.
    test.expect(count).toBeLessThan(10);
  });
});
