import { expect, test } from "vitest";
import { page, userEvent } from "vitest/browser";

test("moves from the selected day into its panel", async () => {
  await userEvent.tab();
  await expect
    .element(page.getByRole("tab", { name: "Saturday" }))
    .toHaveFocus();
  await expect
    .element(page.getByRole("tabpanel", { name: "Saturday" }))
    .toHaveTextContent("Open 10 am to 6 pm");
  await userEvent.keyboard("{ArrowRight}");
  await expect
    .element(page.getByRole("tab", { name: "Sunday" }))
    .toHaveAttribute("aria-selected", "true");
  const panel = page.getByRole("tabpanel", { name: "Sunday" });
  await expect.element(panel).toHaveTextContent("Open noon to 5 pm");
  await userEvent.tab();
  await expect.element(panel).toHaveFocus();
});

test("shows only the hours for the clicked day", async () => {
  await page.getByRole("tab", { name: "Friday" }).click();
  await expect
    .element(page.getByRole("tabpanel", { name: "Friday" }))
    .toHaveTextContent("Open 10 am to 8 pm");
  await expect.element(page.getByRole("tabpanel")).toHaveLength(1);
});
