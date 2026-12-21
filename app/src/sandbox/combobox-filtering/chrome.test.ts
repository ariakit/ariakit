import { expect, test } from "vitest";
import { page, userEvent } from "vitest/browser";
import { expectActiveDescendant } from "#app/test-utils/browser.ts";
import list from "./list.ts";

test("show entire list", async () => {
  await page.getByRole("combobox").click();
  await expect.element(page.getByRole("listbox")).toBeVisible();
  await expect.element(page.getByRole("option")).toHaveLength(list.length);
});

test("filter list", async () => {
  await userEvent.tab();
  await userEvent.keyboard("sa");
  await expect.element(page.getByRole("option")).toHaveLength(5);
  await userEvent.keyboard("{ArrowDown}");
  await expectActiveDescendant(page.getByRole("option", { name: "Salad" }));
  await userEvent.keyboard("{ArrowDown}");
  await expectActiveDescendant(page.getByRole("option", { name: "Sandwich" }));
});

test("no result", async () => {
  await userEvent.tab();
  await userEvent.keyboard("zzz");
  await expect.element(page.getByText("No results found")).toBeVisible();
});
