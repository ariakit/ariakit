import { expect, test } from "vitest";
import { page, userEvent } from "vitest/browser";
import { getBox, getCoveredWidth } from "#app/test-utils/browser/ariakit-ui.ts";

// The row snaps near a card start, which would undo a scroll that reaches only
// the focused button. In a row too narrow for a card, the middle of the row
// would leave the button at the start of the card under a fade.
for (const width of [undefined, 320]) {
  const title = width
    ? "scrolls a button that takes keyboard focus clear of the fades and the buttons in a row too narrow for a card"
    : "scrolls a card that takes keyboard focus clear of the fades and the buttons";
  test(title, async () => {
    if (width) {
      await page.viewport(width, 720);
    }
    const viewport = page.getByRole("list", { name: "Integrations" });
    const connect = viewport.getByRole("button", { name: "Connect" });
    const buttons = [
      page.getByRole("button", {
        name: "Scroll backward",
        includeHidden: true,
      }),
      page.getByRole("button", { name: "Scroll forward", includeHidden: true }),
    ];
    connect.first().element().focus();
    const count = connect.length;
    for (let index = 1; index < count; index++) {
      await userEvent.tab();
      const item = connect.nth(index);
      await expect.element(item).toHaveFocus();
      await expect
        .poll(() => getCoveredWidth({ viewport, item, buttons }))
        .toBe(0);
    }
  });
}

// A scroll that shows the whole card would also scroll the page, though the
// focused button at the bottom of the card already shows.
test("keeps the page still for a focused button in a card that the window cuts", async () => {
  const viewport = page.getByRole("list", { name: "Integrations" });
  const connect = viewport.getByRole("button", { name: "Connect" });
  const buttons = [
    page.getByRole("button", { name: "Scroll backward", includeHidden: true }),
    page.getByRole("button", { name: "Scroll forward", includeHidden: true }),
  ];
  const cardBox = getBox(viewport.getByRole("listitem").first());

  // The top of the cards goes above the window, and their buttons stay in it.
  window.scrollTo(0, cardBox.y + 8);
  const pageOffset = window.scrollY;
  expect(pageOffset).toBeGreaterThan(0);
  connect.first().element().focus();
  const count = connect.length;
  for (let index = 1; index < count; index++) {
    await userEvent.tab();
    const item = connect.nth(index);
    await expect.element(item).toHaveFocus();
    await expect
      .poll(() => getCoveredWidth({ viewport, item, buttons }))
      .toBe(0);
    expect(window.scrollY).toBe(pageOffset);
  }
});
