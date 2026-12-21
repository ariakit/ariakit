import { expect, test } from "vitest";
import { page, userEvent } from "vitest/browser";

test("filters and selects a custom result, then shows an empty state", async () => {
  await page.getByRole("combobox", { name: "Find records" }).click();
  await userEvent.keyboard("annual");
  await expect
    .element(page.getByRole("group", { name: "Files" }))
    .toBeVisible();
  await expect
    .element(page.getByRole("option", { name: /annual_report\.pdf/ }))
    .toMatchTextContent("Documents");
  await page.getByRole("option", { name: /annual_report\.pdf/ }).click();
  await expect
    .element(page.getByRole("combobox", { name: "Find records" }))
    .toHaveValue("annual_report.pdf");
  await expect.element(page.getByRole("listbox")).not.toBeInTheDocument();
  await page.getByRole("combobox", { name: "Find records" }).clear();
  await userEvent.keyboard("No matching record");
  await expect.element(page.getByText("No results found")).toBeVisible();
  await expect.element(page.getByRole("option")).not.toBeInTheDocument();
});
