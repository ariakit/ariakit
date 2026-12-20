import { expect, test } from "vitest";
import { page, userEvent } from "vitest/browser";

test("moves focus without loading until a tab is selected", async () => {
  await page.getByRole("tab", { name: "Sales" }).click();
  await userEvent.keyboard("{ArrowRight}");
  await expect
    .element(page.getByRole("tab", { name: "Traffic" }))
    .toHaveFocus();
  await expect
    .element(page.getByRole("tab", { name: "Sales" }))
    .toHaveAttribute("aria-selected", "true");
  await expect
    .element(page.getByRole("tabpanel", { name: "Sales" }))
    .toHaveAttribute("aria-busy", "false");

  await userEvent.keyboard("{Enter}");
  await expect
    .element(page.getByRole("tabpanel", { name: "Traffic" }))
    .toHaveAttribute("aria-busy", "true");
  await expect
    .element(page.getByRole("tabpanel", { name: "Traffic" }))
    .toHaveAttribute("aria-busy", "false");
  await expect
    .element(page.getByRole("tabpanel", { name: "Traffic" }))
    .toHaveTextContent("Traffic from search doubled since March.");
});
