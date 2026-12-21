import { withFramework } from "#app/test-utils/preview.ts";

withFramework(import.meta.dirname, async ({ test }) => {
  test.use({ javaScriptEnabled: false });

  // Items must keep their native tab order before hydration so keyboard users
  // can reach them while JavaScript is still loading. This includes virtual
  // focus items, whose composite element is not published yet either.
  // https://github.com/ariakit/ariakit/pull/2601
  // https://github.com/ariakit/ariakit/pull/6832
  test("keeps items tabbable before hydration", async ({ page }) => {
    await page.keyboard.press("Tab");
    await test
      .expect(page.getByRole("option", { name: "Starred" }))
      .toBeFocused();

    await page.keyboard.press("Tab");
    await test
      .expect(page.getByRole("option", { name: "Snoozed" }))
      .toBeFocused();

    await page.keyboard.press("Tab");
    await test
      .expect(page.getByRole("option", { name: "Inbox" }))
      .toBeFocused();

    await page.keyboard.press("Tab");
    await test
      .expect(page.getByRole("option", { name: "Archive" }))
      .toBeFocused();

    await page.keyboard.press("Tab");
    await test
      .expect(page.getByRole("option", { name: "Primary" }))
      .toBeFocused();

    await page.keyboard.press("Tab");
    await test
      .expect(page.getByRole("option", { name: "Social" }))
      .toBeFocused();

    await page.keyboard.press("Tab");
    await test
      .expect(page.getByRole("option", { name: "Updates" }))
      .toBeFocused();

    await page.keyboard.press("Tab");
    await test
      .expect(page.getByRole("option", { name: "Drafts" }))
      .toBeFocused();

    await page.keyboard.press("Tab");
    await test.expect(page.getByRole("option", { name: "Sent" })).toBeFocused();

    await page.keyboard.press("Tab");
    await test.expect(page.getByRole("option", { name: "Spam" })).toBeFocused();
  });
});
