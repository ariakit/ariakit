import { withFramework } from "#app/test-utils/preview.ts";

withFramework(import.meta.dirname, async ({ test }) => {
  test("moves the focus to the button before the list with Shift+Tab after a click on a tab", async ({
    q,
    page,
  }) => {
    // The press lands on the text of the tab label, at the end of the tab.
    // WebKit starts the next sequential focus navigation from that text.
    // https://bugs.webkit.org/show_bug.cgi?id=316027
    await q.tab("Brief").click();
    await test.expect(q.tab("Brief")).toBeFocused();
    await page.keyboard.press("Shift+Tab");
    await test.expect(q.button("Outline")).toBeFocused();
    // The selected tab stays in the tab order.
    await page.keyboard.press("Tab");
    await test.expect(q.tab("Brief")).toBeFocused();
  });
});
