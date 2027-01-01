import { expect, test } from "vitest";
import { page, userEvent } from "vitest/browser";
import { expectActiveDescendant } from "#app/test-utils/browser.ts";

const input = page.getByRole("combobox", { name: "Your favorite fruit" });
const listbox = page.getByRole("listbox", { name: "Your favorite fruit" });
const status = page.getByRole("status");
const popover = page.getByRole("dialog", { name: "Your favorite fruit" });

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

test("keeps the popover open with a message when nothing matches", async () => {
  await expect.element(status).toHaveTextContent("");
  await input.click();
  await userEvent.keyboard("x");
  await expect.element(status).toHaveTextContent("No fruits found");
  await expect.element(popover).toMatchTextContent(/^No fruits found/);
  await expect.element(popover).toHaveAttribute("data-open");
  await userEvent.keyboard("{Backspace}");
  await expect.element(page.getByRole("option")).toHaveLength(7);
  await expect.element(popover).not.toMatchTextContent(/No fruits found/);
  await expect.element(status).toHaveTextContent("");
});
