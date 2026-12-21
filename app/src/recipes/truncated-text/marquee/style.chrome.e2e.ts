import { getHiddenText } from "#app/test-utils/marquee.ts";
import { withFramework } from "#app/test-utils/preview.ts";
import { totalStyleRecalculation } from "#app/test-utils/style.ts";

const LONG_TITLE = "Everything We Left Behind in the Summer House by the Lake";
const LONG_ARTIST = "Lantern Coast and the Evening Choir";

withFramework(import.meta.dirname, async ({ test }) => {
  // The compositor moves the texts, and their fades restyle them on each frame.
  // Most of the way, both fades of a long title have their full width, so only
  // the first and the last part of its move may restyle it.
  test("restyles a long title and a short artist only while their fades change", async ({
    page,
  }) => {
    const queue = page.getByRole("region", { name: "Up next", exact: true });
    const title = queue.getByText(LONG_TITLE, { exact: true });
    const artist = queue.getByText(LONG_ARTIST, { exact: true });
    const button = page.getByRole("button", {
      name: new RegExp(`^${LONG_TITLE}`),
      exact: true,
    });
    // Ariakit resets hover intent on scroll, so the anchor must be in view
    // before the pointer moves over it.
    await button.scrollIntoViewIfNeeded();
    await button.hover();
    await test.expect
      .poll(async () => (await getHiddenText(title)).start)
      .toBeGreaterThan(0);
    test.expect((await getHiddenText(artist)).start).toBeGreaterThan(0);
    // Measuring a text restyles it, so the trace waits for the animations.
    const count = await totalStyleRecalculation(page, () =>
      page.evaluate(async () => {
        const animations = document.getAnimations();
        await Promise.all(animations.map((animation) => animation.finished));
      }),
    );
    test.expect(Math.abs((await getHiddenText(title)).end)).toBeLessThan(1);
    test.expect(Math.abs((await getHiddenText(artist)).end)).toBeLessThan(1);
    // At 60 frames per second, a restyle on each frame of the title updates
    // more than 400 elements, and one on each frame of a fade less than 200.
    test.expect(count).toBeLessThan(300);
  });
});
