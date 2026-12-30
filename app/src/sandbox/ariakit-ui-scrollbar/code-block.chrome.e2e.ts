import type { Locator } from "@playwright/test";
import { test as base } from "#app/test-utils/fixtures.ts";
import { withoutPlus } from "#app/test-utils/plus.ts";
import { withFramework } from "#app/test-utils/preview.ts";

// Headless Chrome hides every scrollbar without this.
base.use({ launchOptions: { ignoreDefaultArgs: ["--hide-scrollbars"] } });

/** The scrollbars over the code. They have no role, as the code scrolls. */
function getThumbs(code: Locator) {
  const panel = code.locator("xpath=..");
  return {
    vertical: panel.locator(".ui-scroller-thumb--vertical"),
    horizontal: panel.locator(".ui-scroller-thumb--horizontal"),
  };
}

withFramework(import.meta.dirname, async ({ test }) => {
  test.skip(...withoutPlus);

  test("keeps a long command as tall as a short one", async ({ page }) => {
    const long = page.getByRole("region", { name: "Long command" });
    const short = page.getByRole("region", { name: "Short command" });
    await long.hover();
    await test.expect(getThumbs(long).horizontal).toBeVisible();
    await test.expect(getThumbs(long).vertical).toBeHidden();
    const height = await short.evaluate((node) => node.clientHeight);
    await test.expect(long).toHaveJSProperty("clientHeight", height);
    await test.expect(long).toHaveJSProperty("offsetHeight", height);
  });

  test("scrolls code with a line limit only sideways", async ({ page }) => {
    const code = page.getByRole("region", { name: "First five lines" });
    const { horizontal, vertical } = getThumbs(code);
    await code.hover();
    await test.expect(horizontal).toBeVisible();
    await test.expect(vertical).toBeHidden();
    // The wheel over the scrollbar scrolls the page, as it does over the code.
    await horizontal.hover();
    const pageStart = await page.evaluate(() => window.scrollY);
    await page.mouse.wheel(0, 60);
    await test.expect
      .poll(() => page.evaluate(() => window.scrollY))
      .toBeGreaterThan(pageStart);
    await test.expect(code).toHaveJSProperty("scrollTop", 0);
  });

  // Code contains a sideways scroll, so a swipe doesn't go back in history.
  test("keeps the page in place at the end of a command", async ({ page }) => {
    await page.addStyleTag({ content: "body { width: 200vw }" });
    const code = page.getByRole("region", { name: "Long command" });
    const { horizontal } = getThumbs(code);
    await code.hover();
    await horizontal.hover();
    await page.mouse.wheel(500, 0);
    await test.expect
      .poll(() =>
        code.evaluate(
          (node) => node.scrollWidth - node.clientWidth - node.scrollLeft,
        ),
      )
      .toBeLessThan(1);
    await horizontal.hover();
    const pageLeft = await page.evaluate(() => window.scrollX);
    await page.mouse.wheel(50, 0);
    // The next wheel scrolls the page, so the browser handled the one before.
    const pageStart = await page.evaluate(() => window.scrollY);
    await page.mouse.wheel(0, 60);
    await test.expect
      .poll(() => page.evaluate(() => window.scrollY))
      .toBeGreaterThan(pageStart);
    test.expect(await page.evaluate(() => window.scrollX)).toBe(pageLeft);
  });

  // A scrollbar with room of its own takes the padding below the command, which
  // the copy button needs. Then the button made the command scroll down too.
  test("scrolls a command only sideways", async ({ page }) => {
    const command = page.getByRole("region", { name: "Install command" });
    await test.expect
      .poll(() =>
        command.evaluate((node) => ({
          sideways: node.scrollWidth > node.clientWidth,
          bar: Math.round(
            node.getBoundingClientRect().height - node.clientHeight,
          ),
          down: node.scrollHeight - node.clientHeight,
        })),
      )
      .toEqual({ sideways: true, bar: 10, down: 0 });
  });
});
