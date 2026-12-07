import { withFramework } from "#app/test-utils/preview.ts";
import { getShownDigits, pauseRolls } from "#app/test-utils/rolling-number.ts";

withFramework(import.meta.dirname, async ({ test }) => {
  test("stops the reels one by one from the left", async ({ page, q }) => {
    const number = page.locator(".ui-rolling-number");
    const digits = number.locator(".ui-rolling-number-digit");
    // Each reel rolls 150 ms longer than the reel on its left.
    const durations = await digits.evaluateAll((elements) =>
      elements.map(
        (element) => getComputedStyle(element, "::before").transitionDuration,
      ),
    );
    test.expect(durations).toEqual(["0.9s", "1.05s", "1.2s", "1.35s", "1.5s"]);
    // A draw can repeat the number, so the test spins again until it changes.
    await test
      .expect(async () => {
        await q.button("Spin").click();
        await test.expect(number).not.toHaveText("77777", { timeout: 1000 });
      })
      .toPass();
    await pauseRolls(number, 1);
    const text = await number.textContent();
    test.expect(await getShownDigits(number)).toBe(text);
  });
});
