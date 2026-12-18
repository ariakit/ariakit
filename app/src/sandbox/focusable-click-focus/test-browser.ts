import { withFramework } from "#app/test-utils/preview.ts";

withFramework(import.meta.dirname, async ({ test }) => {
  test("button receives focus on click", async ({ q }) => {
    const button = q.button("Button");
    await button.click();
    await test.expect(button).toBeFocused();
  });

  test("checkbox receives focus on click", async ({ q }) => {
    const checkbox = q.checkbox("Checkbox");
    await checkbox.click();
    await test.expect(checkbox).toBeFocused();
  });

  test("radio receives focus on click", async ({ q }) => {
    const radio = q.radio("Radio A");
    await radio.click();
    await test.expect(radio).toBeFocused();
  });

  test("checkbox receives focus on label click", async ({ q }) => {
    const checkbox = q.checkbox("Checkbox");
    await q.text("Checkbox").click();
    await test.expect(checkbox).toBeFocused();
  });

  test("radio receives focus on label click", async ({ q }) => {
    const radio = q.radio("Radio A");
    await q.text("Radio A").click();
    await test.expect(radio).toBeFocused();
  });

  test("submit input receives focus on click", async ({ q }) => {
    const submit = q.button("Submit");
    await submit.click();
    await test.expect(submit).toBeFocused();
  });

  test("wrapped checkbox receives focus on click", async ({ q }) => {
    const checkbox = q.checkbox("Wrapped");
    await checkbox.click();
    await test.expect(checkbox).toBeFocused();
  });

  test("wrapped checkbox receives focus on label click", async ({ q }) => {
    const checkbox = q.checkbox("Wrapped");
    await q.text("Wrapped").click();
    await test.expect(checkbox).toBeFocused();
  });

  // The press lands on the text at the end of the button, which makes WebKit
  // keep the focus there on Shift+Tab. The fix must still let the focus loop,
  // which reads the tab order after the button's keydown handler, find the
  // button as the first one in the group.
  // https://bugs.webkit.org/show_bug.cgi?id=316027
  test("moves the focus to the end of a focus loop with Shift+Tab after a click on its first button", async ({
    page,
    q,
  }) => {
    await q.button("Undo").click();
    await test.expect(q.button("Undo")).toBeFocused();
    await page.keyboard.press("Shift+Tab");
    await test.expect(q.button("Clear history")).toBeFocused();
  });

  // The toolbar moves its tab stop back to Bold in a capture blur handler,
  // which runs after the button's tab index is out of the tab order for the
  // Shift+Tab search. The fix must restore the tab index before that handler,
  // so that the toolbar's change stays and the toolbar keeps one tab stop.
  // https://github.com/ariakit/ariakit/pull/8884#pullrequestreview-6403333713
  test("keeps one tab stop in a roving toolbar after Shift+Tab from a clicked button", async ({
    page,
    q,
  }) => {
    await q.button("Underline").click();
    await test.expect(q.button("Underline")).toBeFocused();
    await page.keyboard.press("Shift+Tab");
    await test.expect(q.checkbox("Wrapped")).toBeFocused();
    await page.keyboard.press("Tab");
    await test.expect(q.button("Bold")).toBeFocused();
    await page.keyboard.press("Tab");
    await test.expect(q.button("Apply styles")).toBeFocused();
  });
});
