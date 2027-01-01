import { expect, test } from "vitest";
import { page, userEvent } from "vitest/browser";
import { expectActiveDescendant } from "#app/test-utils/browser.ts";

const input = page.getByRole("combobox", { name: "Your favorite fruit" });
const listbox = page.getByRole("listbox", { name: "Your favorite fruit" });
const status = page.getByRole("status");

test("shows only the matches, and picks the first one with Enter", async () => {
  await input.click();
  await expect.element(page.getByRole("option")).toHaveLength(7);
  await userEvent.keyboard("pe");
  await expect.element(page.getByRole("option")).toHaveLength(3);
  await expectActiveDescendant(page.getByRole("option", { name: "Grape" }));
  await userEvent.keyboard("{Enter}");
  await expect.element(input).toHaveValue("Grape");
  await expect.element(listbox).not.toBeInTheDocument();
});

test("says that nothing matches, and hides the empty list", async () => {
  await expect.element(status).toHaveTextContent("");
  await input.click();
  await userEvent.keyboard("x");
  await expect.element(status).toHaveTextContent("No fruits found");
  await expect.element(listbox).not.toBeInTheDocument();
  await userEvent.keyboard("{Backspace}");
  await expect.element(listbox).toBeVisible();
  await expect.element(status).toHaveTextContent("");
});
