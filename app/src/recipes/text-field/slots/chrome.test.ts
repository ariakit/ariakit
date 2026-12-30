import { expect, test } from "vitest";
import { page } from "vitest/browser";
import { getBox } from "#app/test-utils/browser/ariakit-ui.ts";

test("focuses the amount from a click on the symbol", async () => {
  const amount = page.getByRole("textbox", { name: "Amount" });
  await getAmountGroup("Amount").getByText("$").click();
  await expect.element(amount).toHaveFocus();
});

test("mirrors the slots in the right-to-left amount", () => {
  const amount = page.getByRole("textbox", { name: "المبلغ" });
  const symbol = getBox(getAmountGroup("المبلغ").getByText("$"));
  const field = getBox(amount);
  const select = getBox(page.getByRole("combobox", { name: "العملة" }));

  expect(symbol.x).toBeGreaterThanOrEqual(field.x + field.width);
  expect(select.x + select.width).toBeLessThanOrEqual(field.x);
});

test("names and describes the fields with slots", async () => {
  await expect
    .element(page.getByRole("textbox", { name: "Amount" }))
    .toHaveAccessibleDescription("Up to 10,000 per transfer.");
  await expect
    .element(page.getByRole("combobox", { name: "Currency" }))
    .toMatchTextContent("USD");
  await expect
    .element(page.getByRole("textbox", { name: "Email" }))
    .toHaveAttribute("type", "email");
  await expect
    .element(page.getByRole("textbox", { name: "Domain" }))
    .toHaveAccessibleDescription("Verified.");
});

// The symbol is in the same group as its amount.
function getAmountGroup(name: string) {
  const group = page.getByRole("textbox", { name }).element().parentElement;
  if (!group) throw new Error("The field has no group");
  return page.elementLocator(group);
}

test("names and describes the right-to-left fields", async () => {
  await expect
    .element(page.getByRole("textbox", { name: "المبلغ" }))
    .toHaveAccessibleDescription("حتى 10,000 لكل تحويل.");
  await expect
    .element(page.getByRole("combobox", { name: "العملة" }))
    .toMatchTextContent("USD");
  await expect
    .element(page.getByRole("searchbox", { name: "الأعضاء" }))
    .toHaveAttribute("placeholder", "ابحث بالاسم");
});

test("shows the symbol of the chosen currency", async () => {
  await expect
    .element(getAmountGroup("Amount").getByText("$"))
    .toBeInTheDocument();
  await page.getByRole("combobox", { name: "Currency" }).click();
  await page.getByRole("option", { name: "EUR" }).click();
  await expect
    .element(page.getByRole("combobox", { name: "Currency" }))
    .toMatchTextContent("EUR");
  await expect
    .element(getAmountGroup("Amount").getByText("€"))
    .toBeInTheDocument();
  // Each amount keeps its own currency.
  await expect
    .element(getAmountGroup("المبلغ").getByText("$"))
    .toBeInTheDocument();
});

test("shows the initials of the display name", async () => {
  await expect.element(page.getByText("MO")).toBeInTheDocument();
  const name = page.getByRole("textbox", { name: "Display name" });
  await expect.element(name).toHaveValue("Marta Oliveira");
  await name.fill("Tom Becker");
  await expect.element(page.getByText("TB")).toBeInTheDocument();
});
