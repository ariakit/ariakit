import { flushFrames, withFramework } from "#app/test-utils/preview.ts";
import { totalStyleRecalculation } from "#app/test-utils/style.ts";

const FRAMES = 30;

withFramework(import.meta.dirname, async ({ test }) => {
  // The scrollbar uses scroll-driven animations, which can restyle the area on
  // each frame of a scroll.
  test("scrolls an area without a restyle on each frame", async ({ page }) => {
    const area = page.getByRole("group", { name: "Always", exact: true });
    const count = await totalStyleRecalculation(page, () =>
      area.evaluate(async (element, frames) => {
        const distance = element.scrollHeight - element.clientHeight;
        for (let i = 1; i <= frames; i++) {
          element.scrollTop = (distance * i) / frames;
          await new Promise(requestAnimationFrame);
        }
      }, FRAMES),
    );
    test.expect(count).toBeLessThan(FRAMES);
    await test.expect
      .poll(() => area.evaluate((element) => element.scrollTop))
      .toBeGreaterThan(0);
  });

  // A change of an inherited property on the area restyles everything in it,
  // which made popups with a lot of content open slower. The test browser hides
  // its scrollbars, so here the area takes no room for the bar.
  test("starts to scroll without a restyle of its content", async ({
    page,
  }) => {
    const area = page.getByRole("group", { name: "Auto", exact: true });
    const isScrolling = () =>
      area.evaluate((element) => element.scrollHeight > element.clientHeight);
    await area.evaluate((element) => {
      element.style.height = "1000px";
    });
    await test.expect.poll(isScrolling).toBe(false);
    await flushFrames(page);
    const count = await totalStyleRecalculation(page, async () => {
      await area.evaluate((element) => {
        element.style.height = "";
      });
      // The scroll timeline of the area starts on one of the next frames.
      await flushFrames(page, 10);
    });
    test.expect(await isScrolling()).toBe(true);
    const size = await area.locator("*").count();
    test.expect(count).toBeLessThan(size / 2);
  });
});
