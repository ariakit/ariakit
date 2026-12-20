import { expect, test } from "vitest";
import { page } from "vitest/browser";

test("falls back from right to top and bottom", async () => {
  const disclosure = page.getByRole("button", { name: "Accept invite" });
  const popover = page.getByRole("dialog", { name: "Team meeting" });

  // Placement settles asynchronously after viewport and scroll changes, so poll
  // the geometry instead of sampling it once.
  const expectGap = (getGap: (anchor: DOMRect, popover: DOMRect) => number) =>
    expect
      .poll(() => {
        const anchorBox = disclosure.element().getBoundingClientRect();
        const popoverBox = popover.element().getBoundingClientRect();
        return getGap(anchorBox, popoverBox);
      })
      .toBeGreaterThanOrEqual(0);

  await disclosure.click();
  await expect.element(popover).toBeVisible();

  await expectGap(
    (anchor, popover) => popover.x - (anchor.x + anchor.width - 1),
  );

  await page.viewport(480, 1024);
  await expectGap((anchor, popover) => anchor.y - (popover.y + popover.height));

  window.scrollTo(0, 400);
  await expectGap((anchor, popover) => popover.y - (anchor.y + anchor.height));
});
