import { expect, test } from "vitest";
import { page, userEvent } from "vitest/browser";

const cases = ["Select with Tab", "Select with Combobox and Tab"];

for (const label of cases) {
  test(`${label} restores the selected option after switching tabs`, async () => {
    const select = page.getByRole("combobox", { name: label });
    const firstOption = page.getByRole("option").first();
    const lastOption = page.getByRole("option").last();

    await select.click();
    await expect.element(firstOption).toHaveAttribute("aria-selected", "true");
    await expect.element(firstOption).toHaveAttribute("data-active-item");

    await lastOption.click();
    await expect.element(page.getByRole("dialog")).not.toBeInTheDocument();

    await userEvent.keyboard("{ArrowDown}");
    await expect.element(firstOption).not.toBeInViewport();
    await expect.element(lastOption).toBeInViewport();
    await expect.element(lastOption).toHaveAttribute("aria-selected", "true");
    await expect.element(lastOption).toHaveAttribute("data-active-item");
    await expect.element(lastOption).toHaveAttribute("data-focus-visible");

    await userEvent.keyboard("{PageUp}");
    await expect.element(lastOption).not.toBeInViewport();

    await userEvent.keyboard("{ArrowRight}");
    await expect
      .element(page.getByRole("tab", { name: "Tags" }))
      .toHaveAttribute("aria-selected", "true");
    await expect.element(firstOption).toBeInViewport();
    await expect.element(lastOption).not.toBeInViewport();

    await userEvent.keyboard("{ArrowLeft}");
    await expect.element(firstOption).not.toBeInViewport();
    await expect.element(lastOption).toBeInViewport();
  });
}
