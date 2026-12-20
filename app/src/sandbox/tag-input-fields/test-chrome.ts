import { withFramework } from "#app/test-utils/preview.ts";

withFramework(import.meta.dirname, async ({ test }) => {
  // https://github.com/ariakit/ariakit/issues/8904
  test("keeps typing separate after a duplicate paste even when store IDs match", async ({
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

  // https://github.com/ariakit/ariakit/issues/8904
  test("keeps typing separate when a tag input switches stores", async ({
    page,
    context,
    q,
  }) => {
    await context.grantPermissions(["clipboard-read", "clipboard-write"]);
    await page.evaluate(() => navigator.clipboard.writeText("one two"));
    const input = q.textbox("Draft tags");
    await input.click();
    await page.keyboard.type("abc");
    await q.button("Switch draft").click();
    await test.expect(input).toHaveValue("");
    await input.click();
    await page.keyboard.press("ControlOrMeta+v");
    await page.keyboard.type("def");
    await test.expect(input).toHaveValue("def");
    await page.keyboard.press("ControlOrMeta+z");
    await test.expect(input).toHaveValue("");
    await test.expect(q.text("First draft: abc")).toBeVisible();
    await page.keyboard.press("ControlOrMeta+Shift+z");
    await test.expect(input).toHaveValue("def");
    await test.expect(q.text("First draft: abc")).toBeVisible();
  });

  // https://github.com/ariakit/ariakit/issues/8904
  test("restores the draft when setValues clears the input", async ({
    page,
    q,
  }) => {
    const input = q.textbox("Controlled tags");
    await input.click();
    await page.keyboard.type("abc ");
    await test.expect(q.text("Controlled tags: abc")).toBeVisible();
    await test.expect(input).toHaveValue("");
    await page.keyboard.press("ControlOrMeta+z");
    await test.expect(q.text("Controlled tags: none")).toBeVisible();
    await test.expect(input).toHaveValue("abc");
    await page.keyboard.press("ControlOrMeta+z");
    await test.expect(input).toHaveValue("");
    await page.keyboard.press("ControlOrMeta+Shift+z");
    await test.expect(input).toHaveValue("abc ");
    await page.keyboard.press("ControlOrMeta+Shift+z");
    await test.expect(q.text("Controlled tags: abc")).toBeVisible();
    await test.expect(input).toHaveValue("");
  });

  // https://github.com/ariakit/ariakit/issues/8904
  test("keeps trailing text when setValues clears an unchanged draft", async ({
    page,
    q,
  }) => {
    const input = q.textbox("Controlled tags");
    await input.click();
    await page.keyboard.type("def");
    await q.checkbox("Update draft while typing").uncheck();
    await input.selectText();
    await page.keyboard.insertText("abc def");
    await test.expect(q.text("Controlled tags: abc")).toBeVisible();
    await test.expect(input).toHaveValue("def");
    await page.keyboard.press("ControlOrMeta+z");
    await test.expect(q.text("Controlled tags: none")).toBeVisible();
    await test.expect(input).toHaveValue("def");
  });
});
