import type { Locator } from "@playwright/test";
import { withFramework } from "#app/test-utils/preview.ts";

const getBackground = (button: Locator) =>
  button.evaluate((element) => getComputedStyle(element).backgroundColor);

withFramework(import.meta.dirname, async ({ test }) => {
  test("paints the selected layer color while pressed", async ({ page, q }) => {
    const shuffle = q.button("Shuffle");
    const repeat = q.button("Repeat");
    const pressed = await getBackground(shuffle);
    const unpressed = await getBackground(repeat);
    test.expect(pressed).not.toBe(unpressed);
    await repeat.click();
    // The pointer would keep the hover state on the button.
    await page.mouse.move(0, 0);
    await test.expect(repeat).toHaveAttribute("aria-pressed", "true");
    await test.expect.poll(() => getBackground(repeat)).toBe(pressed);
  });
});
