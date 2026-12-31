import { expect, test } from "vitest";
import { page, userEvent } from "vitest/browser";

// https://github.com/ariakit/ariakit/issues/7012
test("hovering a partially visible menubar item does not scroll", async () => {
  await page.getByRole("menuitem", { name: "File" }).click();
  await expect.element(page.getByRole("menu", { name: "File" })).toBeVisible();

  const edit = page.getByRole("menuitem", { name: "Edit" });
  const initialBox = edit.element().getBoundingClientRect();
  // Scrolls a quarter of the item above the viewport, wherever the preview page
  // padding places it.
  const scrollTop = Math.round(initialBox.y + initialBox.height / 4);
  // WebKit can drop the wheel event while the first menu opens. Set the
  // starting position directly and use a real pointer for the hover below.
  window.scrollTo(0, scrollTop);
  await expect.poll(() => scrollY).toBe(scrollTop);

  await expect.element(edit).not.toBeInViewport({ ratio: 1 });
  const box = edit.element().getBoundingClientRect();
  await userEvent.pointer({
    coords: { x: box.x + box.width / 2, y: box.y + box.height - 8 },
  });

  await expect.element(edit).toHaveFocus();
  await expect.element(page.getByRole("menu", { name: "Edit" })).toBeVisible();
  await expect.poll(() => scrollY).toBe(scrollTop);
});
