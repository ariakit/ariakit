import { expect, test } from "vitest";
import { page, userEvent } from "vitest/browser";
import { expectActiveDescendant } from "#app/test-utils/browser.ts";

test("completes the first enabled match only after the minimum length", async () => {
  const input = page.getByRole("combobox", { name: "Available fruit" });
  await userEvent.type(input, "a");
  await expect.element(input).toHaveAttribute("aria-expanded", "false");
  await userEvent.keyboard("p");
  await expectActiveDescendant(page.getByRole("option", { name: "Apple" }));
  await expect.element(input).toHaveValue("apple");
  await expect.element(input).toHaveSelection("ple");
  await userEvent.keyboard("{ArrowDown}");
  await expect.element(input).toHaveValue("Pear");
  await userEvent.keyboard("{Enter}");
  await expect.element(input).toHaveValue("Pear");
  await expect.element(input).toHaveAttribute("aria-expanded", "false");
});
