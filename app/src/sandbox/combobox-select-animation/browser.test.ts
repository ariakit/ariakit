import { describe, expect, test } from "vitest";
import { page, userEvent } from "vitest/browser";

function createTransition(duration = 100) {
  const then = performance.now();
  return () => performance.now() - then < duration;
}

for (const label of ["Favorite fruit", "Store favorite fruit"]) {
  describe(label, () => {
    test("preserves selection across animated show and hide", async () => {
      const select = page.getByRole("combobox", { name: label });
      const listbox = page.getByRole("listbox", { name: label });
      await expect.element(listbox).toHaveLength(0);

      await select.click();
      await expect.element(listbox).toBeVisible();
      await expect.element(select).toHaveFocus();
      await expect
        .element(page.getByRole("option", { name: "Apple" }))
        .toHaveAttribute("aria-selected", "true");
      await expect
        .element(page.getByRole("option", { name: "Apple" }))
        .toHaveAttribute("data-active-item");

      const isLeaving = createTransition();
      await userEvent.keyboard("{Escape}");
      await expect.element(select).toHaveFocus();
      if (isLeaving()) {
        await expect.element(listbox).toBeVisible();
      }
      await expect.element(listbox).toHaveLength(0);

      await userEvent.keyboard("{Enter}");
      await expect
        .element(page.getByRole("option", { name: "Apple" }))
        .toHaveAttribute("data-active-item");
      await userEvent.keyboard("{ArrowDown}");
      await expect
        .element(page.getByRole("option", { name: "Banana" }))
        .toHaveAttribute("data-active-item");
      await userEvent.keyboard("{Enter}");
      await expect.element(listbox).toHaveLength(0);

      await userEvent.keyboard("{Enter}");
      await expect
        .element(page.getByRole("option", { name: "Banana" }))
        .toHaveAttribute("aria-selected", "true");
      await expect
        .element(page.getByRole("option", { name: "Banana" }))
        .toHaveAttribute("data-active-item");
    });

    // https://github.com/ariakit/ariakit/pull/6832
    test("does not scroll or misplace the first popover mount", async () => {
      const select = page.getByRole("combobox", { name: label });
      const listbox = page.getByRole("listbox", { name: label });
      select.element().focus();
      window.scrollTo({ top: 100 });
      const selectBox = select.element().getBoundingClientRect();

      await userEvent.keyboard("{Enter}");

      await expect.element(listbox).toBeVisible();
      const listboxBox = listbox.element().getBoundingClientRect();
      expect(Math.abs(listboxBox.x - selectBox.x)).toBeLessThan(10);
      expect(listboxBox.y).toBeGreaterThan(selectBox.y);
      expect(window.scrollY).toBe(100);
    });

    // https://github.com/ariakit/ariakit/issues/1684
    test("closes when pressing outside the popover", async () => {
      await page.getByRole("combobox", { name: label }).click();
      await userEvent.pointer({ coords: { x: 1, y: 1 }, keys: "[MouseLeft]" });
      await expect
        .element(page.getByRole("listbox", { name: label }))
        .toHaveLength(0);
    });
  });
}
