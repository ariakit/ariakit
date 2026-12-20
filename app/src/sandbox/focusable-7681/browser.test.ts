import { expect, test } from "vitest";
import { page, userEvent } from "vitest/browser";

// Inside a shadow root, the document reports the shadow host as the focused
// element, so a check for focus on the element itself can't see it.
// https://github.com/ariakit/ariakit/issues/7681
test("shows focus-visible on a button focused with Tab in a shadow root", async () => {
  const button = page.getByRole("button", { name: "Shadow action" });
  await expect.element(button).toBeVisible();
  page.getByRole("button", { name: "Document action" }).element().focus();
  await userEvent.tab();

  await expect.poll(() => button.element().matches(":focus")).toBe(true);
  await expect.element(button).toHaveAttribute("data-focus-visible", "true");
  await expect
    .element(page.getByText("Shadow action focus-visible calls: 1"))
    .toBeVisible();
});

// https://github.com/ariakit/ariakit/issues/7681
test("shows focus-visible on a combobox focused with Tab in a shadow root", async () => {
  const button = page.getByRole("button", { name: "Shadow action" });
  await expect.element(button).toBeVisible();
  button.element().focus();
  await userEvent.tab();

  const combobox = page.getByRole("combobox", { name: "Shadow fruit" });
  await expect.poll(() => combobox.element().matches(":focus")).toBe(true);
  await expect.element(combobox).toHaveAttribute("data-focus-visible", "true");
  await expect
    .element(page.getByText("Shadow fruit focus-visible calls: 1"))
    .toBeVisible();
});
