import { expect, test } from "vitest";
import { page } from "vitest/browser";
import { getBox } from "#app/test-utils/browser/ariakit-ui.ts";

test("shows the rows, the loading state, the empty state, and the error state", async () => {
  const table = page.getByRole("table", { name: "API keys" });
  await expect.element(table).toHaveAttribute("aria-busy", "false");
  await expect
    .element(page.getByRole("rowheader", { name: "Production server" }))
    .toBeVisible();

  await page.getByRole("radio", { name: "Loading" }).click();
  await expect.element(table).toHaveAttribute("aria-busy", "true");

  await page.getByRole("radio", { name: "Loaded" }).click();
  await expect.element(table).toHaveAttribute("aria-busy", "false");
  await expect
    .element(page.getByRole("rowheader", { name: "Production server" }))
    .toBeVisible();

  await page.getByRole("radio", { name: "Empty" }).click();
  await expect.element(page.getByText("No API keys yet")).toBeVisible();
  await expect
    .element(page.getByRole("button", { name: "Create key" }))
    .toBeVisible();
  await expect
    .element(page.getByRole("rowheader", { name: "Production server" }))
    .toHaveLength(0);

  await page.getByRole("radio", { name: "Error" }).click();
  await expect
    .element(page.getByRole("alert"))
    .toMatchTextContent("Couldn't load the API keys");

  await page.getByRole("button", { name: "Try again" }).click();
  await expect
    .element(page.getByRole("radio", { name: "Loading" }))
    .toBeChecked();
  await expect.element(table).toHaveAttribute("aria-busy", "true");
  // The button leaves with the error, so focus moves to the heading.
  await expect
    .element(page.getByRole("heading", { name: "API keys" }))
    .toHaveFocus();
});

test("keeps the columns in place when the keys load", async () => {
  const table = page.getByRole("table", { name: "API keys" });
  const getColumnBoxes = () =>
    table
      .getByRole("columnheader")
      .all()
      .map((header) => {
        const { x, width } = getBox(header);
        return { x, width };
      });
  await expect
    .element(page.getByRole("rowheader", { name: "Production server" }))
    .toBeVisible();
  const loadedBoxes = getColumnBoxes();

  await page.getByRole("radio", { name: "Loading" }).click();
  await expect
    .element(page.getByRole("table", { name: "API keys" }))
    .toHaveAttribute("aria-busy", "true");
  expect(getColumnBoxes()).toEqual(loadedBoxes);
});
