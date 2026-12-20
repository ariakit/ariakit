import { expect, test } from "vitest";
import { page, userEvent } from "vitest/browser";

test("renders native checkbox semantics and supports Tab and Space", async () => {
  const terms = page.getByRole("checkbox", { name: "Terms" });
  await expect.element(terms).toHaveAttribute("type", "checkbox");
  await expect.element(terms).toHaveAttribute("aria-checked", "false");

  await userEvent.tab();
  await expect.element(terms).toHaveFocus();

  await userEvent.keyboard("{Space}");
  await expect.element(terms).toBeChecked();
  await userEvent.keyboard("{Space}");
  await expect.element(terms).not.toBeChecked();
});

test("keeps each checkbox implementation in the tab order", async () => {
  const names = [
    "Terms",
    "Controlled",
    "Store",
    "Valued",
    "Dynamic 1",
    "Dynamic 2",
    "Button checkbox: Unchecked",
    "Forwarded undefined",
    "Custom",
    "Apple",
    "Orange",
    "Mango",
  ];

  for (const name of names) {
    await userEvent.tab();
    await expect.element(page.getByRole("checkbox", { name })).toHaveFocus();
  }
});

test("supports uncontrolled, controlled, store, and valued checkboxes", async () => {
  const terms = page.getByRole("checkbox", { name: "Terms" });
  const controlled = page.getByRole("checkbox", { name: "Controlled" });
  const store = page.getByRole("checkbox", { name: "Store" });
  const valued = page.getByRole("checkbox", { name: "Valued" });

  await expect.element(terms).not.toBeChecked();
  await page.getByText("Terms").click();
  await expect.element(terms).toBeChecked();

  await expect.element(controlled).toBeChecked();
  await controlled.click();
  await expect.element(controlled).not.toBeChecked();

  await expect.element(store).toBeChecked();
  await page.getByText("Store").click();
  await expect.element(store).not.toBeChecked();
  store.element().focus();
  await userEvent.keyboard("{Space}");
  await expect.element(store).toBeChecked();
  await userEvent.keyboard("{Space}");
  await expect.element(store).not.toBeChecked();

  await expect.element(valued).toHaveAttribute("value", "accept");
  await page.getByText("Valued").click();
  await expect.element(valued).toBeChecked();
  valued.element().focus();
  await userEvent.keyboard("{Space}");
  await expect.element(valued).not.toBeChecked();
  await userEvent.keyboard("{Space}");
  await expect.element(valued).toBeChecked();
});

test("updates dynamically linked checkbox stores", async () => {
  const first = page.getByRole("checkbox", { name: "Dynamic 1" });
  const second = page.getByRole("checkbox", { name: "Dynamic 2" });

  await expect.element(first).toBeChecked();
  await expect.element(second).toBeChecked();

  await first.click();
  await expect.element(first).not.toBeChecked();
  await expect.element(second).not.toBeChecked();

  await first.click();
  await expect.element(first).toBeChecked();
  await expect.element(second).toBeChecked();

  await second.click();
  await expect.element(first).not.toBeChecked();
  await expect.element(second).not.toBeChecked();

  await second.click();
  await expect.element(first).not.toBeChecked();
  await expect.element(second).toBeChecked();
});

test("supports a checkbox rendered as a button", async () => {
  const unchecked = page.getByRole("checkbox", {
    name: "Button checkbox: Unchecked",
  });
  await expect.element(unchecked).toHaveRole("checkbox");
  await expect.element(unchecked).toHaveAttribute("aria-checked", "false");

  await unchecked.click();
  const checked = page.getByRole("checkbox", {
    name: "Button checkbox: Checked",
  });
  await expect.element(checked).toHaveAttribute("aria-checked", "true");

  await checked.click();
  await expect
    .element(page.getByRole("checkbox", { name: "Button checkbox: Unchecked" }))
    .toHaveAttribute("aria-checked", "false");

  await unchecked.click();
  await expect
    .element(page.getByRole("checkbox", { name: "Button checkbox: Checked" }))
    .toHaveAttribute("aria-checked", "true");

  checked.element().focus();
  await userEvent.keyboard("{Space}");
  await expect
    .element(page.getByRole("checkbox", { name: "Button checkbox: Unchecked" }))
    .toHaveAttribute("aria-checked", "false");

  await userEvent.keyboard("{Space}");
  await expect
    .element(page.getByRole("checkbox", { name: "Button checkbox: Checked" }))
    .toHaveAttribute("aria-checked", "true");

  await userEvent.keyboard("{Enter}");
  await expect
    .element(page.getByRole("checkbox", { name: "Button checkbox: Unchecked" }))
    .toHaveAttribute("aria-checked", "false");

  await userEvent.keyboard("{Enter}");
  await expect
    .element(page.getByRole("checkbox", { name: "Button checkbox: Checked" }))
    .toHaveAttribute("aria-checked", "true");
});

// https://github.com/ariakit/ariakit/issues/7036
test("preserves checkbox semantics when an optional render prop is undefined", async () => {
  const checkbox = page.getByRole("checkbox", { name: "Forwarded undefined" });
  await expect.element(checkbox).toHaveAttribute("aria-checked", "false");

  await checkbox.click();
  await expect
    .element(page.getByRole("checkbox", { name: "Forwarded undefined" }))
    .toHaveAttribute("aria-checked", "true");
});

test("supports a custom visually hidden checkbox", async () => {
  const checkbox = page.getByRole("checkbox", { name: "Custom" });
  await expect.element(checkbox).toBeChecked();

  await page.getByText("Custom").click();
  await expect.element(checkbox).not.toBeChecked();

  await page.getByText("Custom").click();
  await expect.element(checkbox).toBeChecked();

  checkbox.element().focus();
  await userEvent.keyboard("{Space}");
  await expect.element(checkbox).not.toBeChecked();

  await userEvent.keyboard("{Space}");
  await expect.element(checkbox).toBeChecked();

  await userEvent.keyboard("{Enter}");
  await expect.element(checkbox).not.toBeChecked();

  await userEvent.keyboard("{Enter}");
  await expect.element(checkbox).toBeChecked();
});

test("updates independent values in a checkbox group", async () => {
  const group = page.getByRole("group", { name: "Favorite fruits" });
  const apple = page.getByRole("checkbox", { name: "Apple" });
  const orange = page.getByRole("checkbox", { name: "Orange" });
  const mango = page.getByRole("checkbox", { name: "Mango" });

  await expect.element(group).toHaveAttribute("role", "group");
  await expect.element(apple).not.toBeChecked();
  await expect.element(orange).not.toBeChecked();
  await expect.element(mango).not.toBeChecked();

  await apple.click();
  await expect.element(apple).toBeChecked();
  await expect.element(orange).not.toBeChecked();
  await expect.element(mango).not.toBeChecked();

  await apple.click();
  await mango.click();
  await expect.element(apple).not.toBeChecked();
  await expect.element(orange).not.toBeChecked();
  await expect.element(mango).toBeChecked();

  apple.element().focus();
  await userEvent.keyboard("{Space}");
  await expect.element(apple).toBeChecked();

  orange.element().focus();
  await userEvent.keyboard("{Space}");
  await expect.element(apple).toBeChecked();
  await expect.element(orange).toBeChecked();
  await expect.element(mango).toBeChecked();
});
