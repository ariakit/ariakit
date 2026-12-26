import { withFramework } from "#app/test-utils/preview.ts";

withFramework(import.meta.dirname, async ({ test }) => {
  test("keeps Send at the end and in the arrow key order", async ({
    page,
    q,
  }) => {
    const toolbar = await q.toolbar("Message options").boundingBox();
    const send = await q.button("Send").boundingBox();
    test.expect(toolbar).not.toBeNull();
    test.expect(send).not.toBeNull();
    if (!toolbar || !send) return;
    test.expect(send.x + send.width).toBeCloseTo(toolbar.x + toolbar.width, 0);
    await q.textbox("Message").focus();
    await page.keyboard.press("Tab");
    await test.expect(q.button("Attach files")).toBeFocused();
    await page.keyboard.press("End");
    await test.expect(q.button("Send")).toBeFocused();
    await test
      .expect(q.button("Send"))
      .toHaveAttribute("aria-disabled", "true");
    await page.keyboard.press("Enter");
    await test.expect(q.list("Messages")).toBeEmpty();
    await q.textbox("Message").fill("Hello");
    await test.expect(q.button("Send")).not.toHaveAttribute("aria-disabled");
    await q.button("Send").click();
    await test.expect(q.listitem()).toContainText("Hello");
  });

  test("keeps the lines of a message from Shift+Enter", async ({ page, q }) => {
    await q.textbox("Message").click();
    await page.keyboard.type("Hello");
    await page.keyboard.press("Shift+Enter");
    await page.keyboard.type("world");
    await page.keyboard.press("Enter");
    // The rendered text, unlike the text content, shows the line break.
    await test.expect
      .poll(() => q.listitem().innerText())
      .toContain("Hello\nworld");
  });
});
