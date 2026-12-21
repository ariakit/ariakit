import { gotoAndHydrate, withFramework } from "#app/test-utils/preview.ts";

const SHOW_TIMEOUT = 20;

withFramework(import.meta.dirname, async ({ test }) => {
  test("hideOnClick blocks the hovercard after a click with no mouse move before it", async ({
    page,
  }) => {
    const anchor = page.getByRole("link", {
      name: "Ariakit docs",
      exact: true,
    });
    const hovercard = page.getByRole("dialog", {
      name: "Docs preview",
      exact: true,
    });
    const box = await anchor.boundingBox();
    test.expect(box).not.toBeNull();
    if (!box) return;
    const x = box.x + box.width / 2;
    const y = box.y + box.height / 2;
    // The page loads again under the resting mouse, so the click is the first
    // mouse event that reaches the anchor.
    await page.mouse.move(x, y);
    await gotoAndHydrate(page, page.url());
    await page.mouse.down();
    await page.mouse.up();
    await page.mouse.move(x + 2, y);
    await page.mouse.move(x + 4, y);
    // The hovercard would show after the show timeout, and no state shows that
    // the timeout passed without it.
    await page.waitForTimeout(SHOW_TIMEOUT + 100);
    await test.expect(hovercard).toBeHidden();
  });
});
