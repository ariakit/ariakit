import { test as base } from "#app/test-utils/fixtures.ts";
import { withFramework } from "#app/test-utils/preview.ts";

// With this value, Firefox itself scrolls sideways while Shift is down, and
// still reports a vertical wheel. It's the default on Windows and Linux.
base.use({
  launchOptions: { firefoxUserPrefs: { "mousewheel.with_shift.action": 4 } },
});

withFramework(import.meta.dirname, async ({ test }) => {
  test("scrolls sideways with Shift and the wheel", async ({ page }) => {
    const area = page.getByRole("group", { name: "Overlay both ways" });
    await area.hover();
    await area
      .locator("xpath=..")
      .locator(".ui-scroller-thumb--horizontal")
      .hover();
    await page.keyboard.down("Shift");
    await page.mouse.wheel(0, 60);
    await test.expect(area).not.toHaveJSProperty("scrollLeft", 0);
    await test.expect(area).toHaveJSProperty("scrollTop", 0);
  });
});
