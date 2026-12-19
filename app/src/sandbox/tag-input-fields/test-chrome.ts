import { withFramework } from "#app/test-utils/preview.ts";

withFramework(import.meta.dirname, async ({ test }) => {
  // https://github.com/ariakit/ariakit/issues/8904
  test("keeps typing in separate tag fields independent after a duplicate paste", async ({
    page,
    context,
    q,
  }) => {
    await context.grantPermissions(["clipboard-read", "clipboard-write"]);
    await page.evaluate(() => navigator.clipboard.writeText("one+two"));
    const first = q.textbox("Dot tags");
    const second = q.textbox("Plus tags");
    await second.click();
    await page.keyboard.press("ControlOrMeta+v");
    await test.expect(q.text("Plus tags values: one, two")).toBeVisible();

    await first.click();
    await page.keyboard.type("abc");
    await second.click();
    await page.keyboard.press("ControlOrMeta+v");
    await page.keyboard.type("def");
    await test.expect(second).toHaveValue("def");
    await page.keyboard.press("ControlOrMeta+z");
    await test.expect(second).toHaveValue("");
    await test.expect(first).toHaveValue("abc");
    await page.keyboard.press("ControlOrMeta+Shift+z");
    await test.expect(second).toHaveValue("def");
    await test.expect(first).toHaveValue("abc");
  });
});
