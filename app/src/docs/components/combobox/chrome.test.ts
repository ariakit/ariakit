import { expect, test } from "vitest";
import { page, userEvent } from "vitest/browser";
import { expectActiveDescendant } from "#app/test-utils/browser.ts";

const input = page.getByRole("combobox", { name: "Destination" });

test("filters cities and accepts the highlighted suggestion", async () => {
  await input.click();
  await userEvent.keyboard("san");
  await expect.element(page.getByRole("option")).toHaveLength(2);
  await userEvent.keyboard("{ArrowDown}");
  await expectActiveDescendant(page.getByRole("option", { name: "San Diego" }));
  await userEvent.keyboard("{ArrowDown}");
  await expectActiveDescendant(page.getByRole("option", { name: "San Juan" }));
  await userEvent.keyboard("{Enter}");
  await expect.element(input).toHaveValue("San Juan");
  await expect.element(input).toHaveAttribute("aria-expanded", "false");
});

test("restores suggestions when the search changes", async () => {
  await input.click();
  await userEvent.keyboard("osx");
  await expect.element(page.getByText("No matching cities")).toBeVisible();
  await userEvent.keyboard("{Backspace}");
  await page.getByRole("option", { name: "Osaka" }).click();
  await expect.element(input).toHaveValue("Osaka");
});
