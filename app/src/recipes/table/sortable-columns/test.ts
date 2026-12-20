import { expect, test } from "vitest";
import { page } from "vitest/browser";

test("sorts the rows by the column that people choose", async () => {
  const table = page.getByRole("table", { name: "Payments" });
  const firstRow = table.getByRole("row").nth(1);
  await expect
    .element(table.getByRole("columnheader", { name: "Date" }))
    .toHaveAttribute("aria-sort", "descending");
  // The status message announces only the sorts that people make.
  await expect.element(page.getByRole("status")).toBeEmptyDOMElement();

  // Amounts start with the largest value.
  await table.getByRole("button", { name: "Amount" }).click();
  await expect
    .element(table.getByRole("columnheader", { name: "Amount" }))
    .toHaveAttribute("aria-sort", "descending");
  await expect
    .element(table.getByRole("columnheader", { name: "Date" }))
    .toHaveAttribute("aria-sort", "none");
  await expect
    .element(page.getByRole("status"))
    .toHaveTextContent("Sorted by Amount, descending");
  await expect.element(firstRow).toMatchTextContent("$487.14");

  await table.getByRole("button", { name: "Amount" }).click();
  await expect
    .element(table.getByRole("columnheader", { name: "Amount" }))
    .toHaveAttribute("aria-sort", "ascending");
  await expect.element(firstRow).toMatchTextContent("$12.00");

  // Text starts with A.
  await table.getByRole("button", { name: "Customer" }).click();
  await expect
    .element(table.getByRole("columnheader", { name: "Customer" }))
    .toHaveAttribute("aria-sort", "ascending");
  await expect.element(firstRow).toMatchTextContent("amara@example.com");
});

test("shows the rows one page at a time", async () => {
  const table = page.getByRole("table", { name: "Payments" });
  await expect.element(page.getByText("1–8 of 21 results")).toBeVisible();
  // Screen readers read the whole range, not only the numbers that change.
  await expect
    .element(page.getByText("1–8 of 21 results"))
    .toHaveAttribute("aria-atomic", "true");
  await expect
    .element(page.getByRole("button", { name: "Previous" }))
    .toHaveAttribute("aria-disabled", "true");

  await page.getByRole("button", { name: "Next" }).click();
  await expect.element(page.getByText("9–16 of 21 results")).toBeVisible();
  await page.getByRole("button", { name: "Next" }).click();
  await expect.element(page.getByText("17–21 of 21 results")).toBeVisible();
  // The head row and the last 5 rows.
  await expect.element(table.getByRole("row")).toHaveLength(6);
  await expect
    .element(page.getByRole("button", { name: "Next" }))
    .toHaveAttribute("aria-disabled", "true");

  // A new sort starts again from the first page.
  await table.getByRole("button", { name: "Amount" }).click();
  await expect.element(page.getByText("1–8 of 21 results")).toBeVisible();
});
