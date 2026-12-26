import { withFramework } from "#app/test-utils/preview.ts";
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
});
