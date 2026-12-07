import { withFramework } from "#app/test-utils/preview.ts";
import {
  clickRepeatedly,
  getShownDigits,
} from "#app/test-utils/rolling-number.ts";

withFramework(import.meta.dirname, async ({ test }) => {
  test("rolls every digit when people click quickly", async ({ page, q }) => {
    const number = page.locator("dd .ui-rolling-number");
    await test.expect(number).toHaveText("$79.99");
    // Each click rolls the cents nine steps, and the next click comes before
    // the roll ends.
    const lines = await clickRepeatedly({
      button: q.button("Increase quantity"),
      number,
      clicks: 4,
      interval: 250,
    });
    await test.expect(number).toHaveText("$399.95");
    test.expect(lines.remounts).toBe(0);
    test.expect(await getShownDigits(number)).toBe("39995");
  });

  test("shows digits at once when changes outpace the rolls", async ({
    page,
    q,
  }) => {
    const number = page.locator("dd .ui-rolling-number");
    // About 60 changes per second, nine steps each for the cents. Without the
    // digits shown at once, the strips would fall far behind and leave the
    // windows empty.
    const lines = await clickRepeatedly({
      button: q.button("Increase quantity"),
      number,
      clicks: 11,
      interval: 16,
    });
    await test.expect(number).toHaveText("$959.88");
    test.expect(lines.remounts).toBeGreaterThan(0);
    // The strip has 70 lines, and the window shows the line at the top and the
    // next one while it rolls.
    test.expect(lines.min).toBeGreaterThanOrEqual(0);
    test.expect(lines.max).toBeLessThanOrEqual(69);
    test.expect(await getShownDigits(number)).toBe("95988");
  });

  test("keeps the focus on a quantity button at its limit", async ({ q }) => {
    // A button that becomes natively disabled loses the focus of its press.
    const increase = q.button("Increase quantity");
    const decrease = q.button("Decrease quantity");
    await increase.press("Enter");
    await decrease.press("Enter");
    await test.expect(q.textbox("Quantity")).toHaveValue("1");
    await test.expect(decrease).toHaveAttribute("aria-disabled", "true");
    await test.expect(decrease).toBeFocused();
    for (let quantity = 1; quantity < 12; quantity++) {
      await increase.press("Enter");
    }
    await test.expect(q.textbox("Quantity")).toHaveValue("12");
    await test.expect(increase).toHaveAttribute("aria-disabled", "true");
    await test.expect(increase).toBeFocused();
  });
});
