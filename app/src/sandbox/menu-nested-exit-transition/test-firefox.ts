import { withFramework } from "#app/test-utils/preview.ts";

withFramework(import.meta.dirname, async ({ test }) => {
  // Without the fix, only Firefox shows the submenu in this fixture. Chrome
  // sends a mouseleave to the submenu button when the closing menu becomes
  // inert under the pointer, which cancels the pending show.
  test("doesn't open a submenu when the pointer moves onto it as the menu closes", async ({
    page,
    q,
  }) => {
    await q.button("Edit").click();
    await test.expect(q.menu("Edit")).toHaveAttribute("data-enter");
    const undo = await q.menuitem("Undo").boundingBox();
    const find = await q.menuitem("Find").boundingBox();
    if (!undo || !find) throw new Error("The menu items have no box");
    await page.mouse.move(undo.x + 8, undo.y + undo.height / 2);
    // A hand keeps moving after the click that closes the menu. The move must
    // come before the menu becomes inert with its leave state, after the first
    // paint of the close, so the mouse moves right after the release, without
    // the checks of a locator click.
    await page.mouse.down();
    await page.mouse.up();
    await page.mouse.move(find.x + 8, find.y + find.height / 2);
    // A submenu shows 150ms after the pointer moves onto its button. No state
    // tracks the pending show, so wait past that timeout before checking that
    // the submenu stays closed.
    await page.waitForTimeout(200);
    await test.expect(q.menu("Find")).toBeHidden();
  });
});
