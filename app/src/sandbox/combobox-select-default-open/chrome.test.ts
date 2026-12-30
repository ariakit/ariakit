import { expect, test } from "vitest";
import { page, userEvent } from "vitest/browser";
import { expectVerticallyCentered } from "#app/test-utils/browser/scroll.ts";

// https://github.com/ariakit/ariakit/pull/6832
// https://github.com/ariakit/ariakit/issues/7068
test("presents the selected item when the popup starts open", async () => {
  const onion = page.getByRole("option", { name: "Onion" });
  await expect.element(onion).toHaveAttribute("data-active-item");

  await expectVerticallyCentered(page.getByRole("listbox"), onion);
  await expect
    .element(page.getByRole("combobox", { name: "Vegetable" }))
    .toHaveFocus();
});

// https://github.com/ariakit/ariakit/issues/7068
test("navigates from the control when the popup starts open", async () => {
  await expect
    .element(page.getByRole("option", { name: "Onion" }))
    .toHaveAttribute("data-active-item");

  await userEvent.keyboard("{ArrowDown}");

  await expect
    .element(page.getByRole("option", { name: "Parsnip" }))
    .toHaveAttribute("data-active-item");
  await expect
    .element(page.getByRole("combobox", { name: "Vegetable" }))
    .toHaveFocus();
});
