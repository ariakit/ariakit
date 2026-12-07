import { withFramework } from "#app/test-utils/preview.ts";

withFramework(import.meta.dirname, async ({ test }) => {
  test("announces the count with its phrase", async ({ q }) => {
    await test.expect(q.status()).toHaveText("0 items in your cart");
    await q.button("Add to cart").click();
    await test.expect(q.status()).toHaveText("1 item in your cart");
    await q.button("Add to cart").click();
    await test.expect(q.status()).toHaveText("2 items in your cart");
  });

  test("copies the phrase around the count as one line", async ({
    page,
    q,
  }) => {
    await page.context().grantPermissions(["clipboard-read"]);
    await q.button("Add to cart").click();
    const status = q.status();
    await test.expect(status).toHaveText("1 item in your cart");
    await status.selectText();
    await page.keyboard.press("ControlOrMeta+c");
    const copied = await page.evaluate(() => navigator.clipboard.readText());
    test.expect(copied).toBe("1 item in your cart");
  });
});
