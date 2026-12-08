import { withFramework } from "#app/test-utils/preview.ts";

withFramework(import.meta.dirname, async ({ test }) => {
  test("opens the details with the button or a click on the row", async ({
    page,
    q,
  }) => {
    const button = q.button("Details of 8f3a2c1");
    const detailsId = await button.getAttribute("aria-controls");
    const details = page.locator(`[id="${detailsId}"]`);
    await test
      .expect(q.button("Details of d41b9e7"))
      .toHaveAttribute("aria-expanded", "true");
    await test.expect(button).toHaveAttribute("aria-expanded", "false");
    await test.expect(details).toBeHidden();

    // The row clicks its button but doesn't focus it, so a mouse click doesn't
    // show the focus ring of the button.
    await q.text("Add delivery window to the order summary").click();
    await test.expect(button).toHaveAttribute("aria-expanded", "true");
    await test.expect(details).toBeVisible();
    await test.expect(details).toContainText("Install dependencies");
    await test.expect(button).not.toBeFocused();

    await button.click();
    await test.expect(button).toHaveAttribute("aria-expanded", "false");
    await test.expect(details).toBeHidden();
  });

  test("follows the commit link without toggling the row", async ({
    page,
    q,
  }) => {
    await q.link("8f3a2c1").click();
    await test.expect(page).toHaveURL(/#8f3a2c1$/);
    await test
      .expect(q.button("Details of 8f3a2c1"))
      .toHaveAttribute("aria-expanded", "false");
  });
});
