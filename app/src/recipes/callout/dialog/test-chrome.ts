import { withFramework } from "#app/test-utils/preview.ts";

withFramework(import.meta.dirname, async ({ query, test }) => {
  test("shows the caution in the dialog with its type word", async ({
    page,
    q,
  }) => {
    const disclosure = q.button("Delete workspace");
    await disclosure.click();
    const dialog = query(q.alertdialog("Delete “Marketing site”?"));
    await test.expect(dialog.button("Cancel")).toBeFocused();
    await test.expect(dialog.note()).toHaveText(/^CautionThis also removes/);
    await test
      .expect(q.alertdialog())
      .toHaveAccessibleDescription(
        "Members lose access to the workspace and its settings. Caution This also removes 12 deployments and 3 domains. You can't undo this.",
      );
    await page.keyboard.press("Escape");
    await test.expect(q.alertdialog()).toHaveCount(0);
    await test.expect(disclosure).toBeFocused();
  });
});
