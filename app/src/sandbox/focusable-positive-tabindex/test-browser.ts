import { withFramework } from "#app/test-utils/preview.ts";

withFramework(import.meta.dirname, async ({ test }) => {
  // The search field comes first in the tab order, so Shift+Tab from Publish
  // moves to Drafts. The WebKit fix for a press on the text of a button must
  // not make this search follow the DOM order, where the search field comes
  // right before Publish.
  // https://bugs.webkit.org/show_bug.cgi?id=316027
  // https://github.com/ariakit/ariakit/pull/8884#discussion_r4971751341
  test("moves the focus to the previous element in the tab order with Shift+Tab after a click on the button padding", async ({
    page,
    q,
  }) => {
    const publish = q.button("Publish");
    // The press lands on the padding of the button, not on its text.
    await publish.click({ position: { x: 4, y: 4 } });
    await test.expect(publish).toBeFocused();
    await page.keyboard.press("Shift+Tab");
    await test.expect(q.button("Drafts")).toBeFocused();
  });
});
