import { expect, test } from "vitest";
import { page, userEvent } from "vitest/browser";

test("names each radio after its row and its column", async () => {
  const table = page.getByRole("table", { name: "What Sam can do" });
  await expect
    .element(table.getByRole("radio", { name: "Orders Edit" }))
    .toBeChecked();
  await expect
    .element(table.getByRole("radio", { name: "Settings None" }))
    .toBeChecked();
  await expect
    .element(table.getByRole("radio", { name: "Customers Edit" }))
    .not.toBeChecked();
});

test("moves in one row with the arrow keys and to the next row with Tab", async () => {
  await userEvent.tab();
  await expect
    .element(page.getByRole("radio", { name: "Orders Edit" }))
    .toHaveFocus();
  await userEvent.keyboard("{ArrowLeft}");
  await expect
    .element(page.getByRole("radio", { name: "Orders View" }))
    .toBeChecked();
  await expect
    .element(page.getByRole("radio", { name: "Orders Edit" }))
    .not.toBeChecked();
  await userEvent.keyboard("{ArrowLeft}");
  await expect
    .element(page.getByRole("radio", { name: "Orders None" }))
    .toBeChecked();
  await userEvent.tab();
  await expect
    .element(page.getByRole("radio", { name: "Customers View" }))
    .toHaveFocus();
});

test("checks a level with a click next to its circle", async () => {
  const radio = page.getByRole("radio", { name: "Invoices Edit" });
  const cell = page.elementLocator(radio.element().closest("td")!);
  await cell.click({ position: { x: 4, y: 4 } });
  await expect.element(radio).toBeChecked();
  await expect
    .element(page.getByRole("radio", { name: "Invoices View" }))
    .not.toBeChecked();
  await expect
    .element(page.getByRole("radio", { name: "Customers View" }))
    .toBeChecked();
});
