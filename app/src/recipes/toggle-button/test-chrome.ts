import type { Locator } from "@playwright/test";
import {
  expectMedia,
  forEachColorScheme,
  getCapture,
  hoverOver,
  withCaptures,
} from "#app/test-utils/ariakit-ui.ts";

const getBackground = (button: Locator) =>
  button.evaluate((element) => getComputedStyle(element).backgroundColor);

withCaptures(import.meta.dirname, async ({ id, test }) => {
  test("paints the surface while pressed", async ({ page, q }) => {
    const shuffle = q.button("Shuffle");
    const repeat = q.button("Repeat");
    await test.expect(shuffle).toHaveAttribute("aria-pressed", "true");
    await test.expect(repeat).toHaveAttribute("aria-pressed", "false");
    const pressed = await getBackground(shuffle);
    const unpressed = await getBackground(repeat);
    test.expect(pressed).not.toBe(unpressed);
    await repeat.click();
    // The pointer would keep the hover state on the button.
    await page.mouse.move(0, 0);
    await test.expect(repeat).toHaveAttribute("aria-pressed", "true");
    await test.expect.poll(() => getBackground(repeat)).toBe(pressed);
    await repeat.click();
    await page.mouse.move(0, 0);
    await test.expect(repeat).toHaveAttribute("aria-pressed", "false");
    await test.expect.poll(() => getBackground(repeat)).toBe(unpressed);
  });

  test("shows the hover state on a pressed toggle", async ({ q }) => {
    const shuffle = q.button("Shuffle");
    const pressed = await getBackground(shuffle);
    await hoverOver(shuffle);
    await test.expect.poll(() => getBackground(shuffle)).not.toBe(pressed);
  });

  test("scales a pressed toggle while pressed", async ({ page, q }) => {
    const shuffle = q.button("Shuffle");
    await test.expect(shuffle).toHaveAttribute("aria-pressed", "true");
    await hoverOver(shuffle);
    await page.mouse.down();
    // A press turns the toggle off, so it isn't settled like a current link,
    // which keeps its full size.
    await test.expect
      .poll(() =>
        shuffle.evaluate((element) => getComputedStyle(element).scale),
      )
      .not.toBe("none");
    await page.mouse.up();
    await test.expect(shuffle).toHaveAttribute("aria-pressed", "false");
  });

  // Forced colors replace the pressed surface with the canvas color.
  test("paints a pressed toggle with the highlight colors in forced colors @visual", async ({
    page,
    q,
    visual,
  }) => {
    await page.emulateMedia({ forcedColors: "active" });
    await forEachColorScheme(page, async (colorScheme) => {
      await expectMedia(page, "(forced-colors: active)");
      await test
        .expect(q.button("Shuffle"))
        .toHaveAttribute("aria-pressed", "true");
      await visual(
        getCapture(q.group("Playback"), colorScheme, {
          item: `${id}/forced-colors`,
        }),
      );
    });
  });
});
