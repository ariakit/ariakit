import { withFramework } from "#app/test-utils/preview.ts";

withFramework(import.meta.dirname, async ({ test }) => {
  test("keeps the text layer transparent in forced colors", async ({
    page,
  }) => {
    await page.emulateMedia({ forcedColors: "active" });
    const text = page.locator(".ui-rolling-number-text");
    await test.expect(text).toHaveText("1,299");
    await test.expect(text).toHaveCSS("color", "rgba(0, 0, 0, 0)");
  });

  test("copies the number as text", async ({ page }) => {
    await page.context().grantPermissions(["clipboard-read"]);
    const number = page.locator(".ui-rolling-number");
    await number.dblclick();
    await page.keyboard.press("ControlOrMeta+c");
    const copied = await page.evaluate(() => navigator.clipboard.readText());
    test.expect(copied).toBe("1,299");
  });
});
