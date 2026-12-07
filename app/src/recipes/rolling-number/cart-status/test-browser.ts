import { withFramework } from "#app/test-utils/preview.ts";

withFramework(import.meta.dirname, async ({ test }) => {
  test("selects the phrase around the count as one line", async ({
    page,
    q,
  }) => {
    await q.button("Add to cart").click();
    const status = q.status();
    await test.expect(status).toHaveText("1 item in your cart");
    // Chromium and Safari copy a line break after a block box, even an empty
    // one, so the parts of the number must not reach the selection.
    await status.selectText();
    const selection = await page.evaluate(
      () => getSelection()?.toString() ?? "",
    );
    test.expect(selection).toBe("1 item in your cart");
  });
});
