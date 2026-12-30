import { expect, test } from "vitest";
import { page, userEvent } from "vitest/browser";

const lists = [
  { label: "Popover fruit", prefix: "Popover" },
  { label: "List fruit", prefix: "List" },
];

for (const { label, prefix } of lists) {
  // Inside a shadow root, the document reports the shadow host as the focused
  // element, so a check for focus on the list itself can't see it.
  // https://github.com/ariakit/ariakit/issues/7657
  test(`returns focus from the list to the combobox in a shadow root (${label})`, async () => {
    const combobox = page.getByRole("combobox", { name: label });
    await combobox.click();
    await expect.element(combobox).toHaveAttribute("aria-expanded", "true");

    // The padding around the items belongs to the list, not to an item.
    await page
      .getByRole("listbox", { name: `${label} options` })
      .click({ position: { x: 4, y: 4 } });
    await expect.poll(() => combobox.element().matches(":focus")).toBe(true);

    await userEvent.keyboard("{ArrowDown}");
    await expect.poll(() => combobox.element().matches(":focus")).toBe(true);
    await expect
      .element(page.getByRole("option", { name: `${prefix} Apple` }))
      .toHaveAttribute("data-active-item");
    await userEvent.keyboard("{ArrowDown}");
    await expect
      .element(page.getByRole("option", { name: `${prefix} Banana` }))
      .toHaveAttribute("data-active-item");
  });

  // Same cause as above: the auto select effect checks that the combobox has
  // focus, and the document reports the shadow host instead.
  // https://github.com/ariakit/ariakit/issues/7677
  test(`activates the first item when typing in a shadow root (${label})`, async () => {
    const combobox = page.getByRole("combobox", { name: label });
    await combobox.click();
    await userEvent.keyboard("a");
    await expect.element(combobox).toHaveValue("a");

    const apple = page.getByRole("option", { name: `${prefix} Apple` });
    await expect.element(apple).toHaveAttribute("data-active-item");

    await userEvent.keyboard("{Enter}");
    await expect.element(combobox).toHaveValue("Apple");
  });
}
