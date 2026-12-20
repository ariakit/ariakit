import { expect, test } from "vitest";
import { page, userEvent } from "vitest/browser";

test("https://github.com/ariakit/ariakit/issues/3941", async () => {
  await page.getByRole("combobox").click();
  await expect.element(page.getByRole("dialog")).toBeVisible();

  await userEvent.keyboard("{ArrowDown}");
  await userEvent.keyboard("{ArrowLeft}");
  await expect
    .element(page.getByRole("tab", { name: "Guide 6" }))
    .toHaveAttribute("data-active-item");
  await expect
    .element(page.getByRole("tab", { name: "Guide 6" }))
    .toHaveAttribute("data-focus-visible");
  await expect
    .element(page.getByRole("tab", { name: "Guide 6" }))
    .toHaveAttribute("aria-selected", "true");

  await userEvent.keyboard("ann");
  await userEvent.keyboard("{Backspace}");
  await expect
    .element(page.getByRole("tab", { name: "Guide 0" }))
    .toHaveAttribute("data-active-item");
  await expect
    .element(page.getByRole("tab", { name: "Guide 0" }))
    .toHaveAttribute("data-focus-visible");
  await expect
    .element(page.getByRole("tab", { name: "Guide 0" }))
    .toHaveAttribute("aria-selected", "true");
  // "Guide 0" is also true for "ann", where the Components tab has no results
  // and is disabled. Wait for the results of "an" before moving.
  await expect
    .element(page.getByRole("tab", { name: "Components 1" }))
    .toBeEnabled();

  await userEvent.keyboard("{ArrowRight}");
  await expect
    .element(page.getByRole("tab", { name: "Components 1" }))
    .toHaveAttribute("data-active-item");
  await expect
    .element(page.getByRole("tab", { name: "Components 1" }))
    .toHaveAttribute("data-focus-visible");
  await expect
    .element(page.getByRole("tab", { name: "Components 1" }))
    .toHaveAttribute("aria-selected", "true");

  await expect
    .element(page.getByRole("tab", { name: "Guide 0" }))
    .toHaveAttribute("aria-selected", "false");
  await expect
    .element(page.getByRole("tab", { name: "Guide 0" }))
    .not.toHaveAttribute("data-focus-visible");
  await expect
    .element(page.getByRole("tab", { name: "Guide 0" }))
    .not.toHaveAttribute("data-active-item");
});
