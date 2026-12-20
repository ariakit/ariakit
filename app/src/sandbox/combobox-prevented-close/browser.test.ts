import { describe, expect, test } from "vitest";
import { page, userEvent } from "vitest/browser";

const labels = ["Fruit", "Vegetable"];

for (const label of labels) {
  describe(label, () => {
    // https://github.com/ariakit/ariakit/issues/7616
    test("a prevented close keeps the popup placed", async () => {
      const select = page.getByRole("combobox", { name: label });
      const listbox = page.getByRole("listbox", { name: label });
      await select.click();
      // Until the popup finishes entering, it stays mounted through a prevented
      // close.
      await expect.element(listbox).toHaveAttribute("data-enter");

      // The popup starts at its unplaced origin. Wait until it's placed below
      // the select, so Escape runs on a placed popup.
      await expect
        .poll(
          () =>
            listbox.element().getBoundingClientRect().top -
            select.element().getBoundingClientRect().bottom,
        )
        .toBeGreaterThanOrEqual(0);

      await userEvent.keyboard("{Escape}");
      await expect.element(listbox).toBeVisible();

      for (let i = 0; i < 15; i += 1) {
        await userEvent.keyboard("{ArrowDown}");
      }
      const option = page.getByRole("option", { name: `${label} 16` });
      await expect.element(option).toHaveAttribute("data-active-item");
      await expect.element(option).toBeInViewport();
    });
  });
}
