import { expect, test } from "vitest";
import { page, userEvent } from "vitest/browser";

// Fractional slide widths can leave a slide that shows whole a fraction of a
// pixel past the space between the fades, and a scroll for it would move the
// row past slides that already show.
test("keeps the row still for a button in a slide that already shows", async () => {
  const carousel = page.getByRole("region", { name: "Templates" });
  const slides = carousel.getByRole("group");
  const buttons = carousel.getByRole("button", { name: "Use template" });
  const getScrollLeft = () =>
    slides.first().element().parentElement?.scrollLeft ?? Number.NaN;
  buttons.first().element().focus();
  // The first three slides show whole at the default width.
  for (let index = 1; index < 3; index++) {
    await userEvent.tab();
    await expect.element(buttons.nth(index)).toHaveFocus();
    expect(getScrollLeft()).toBe(0);
  }
});
