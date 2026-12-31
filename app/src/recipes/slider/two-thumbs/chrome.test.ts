import { expect, test } from "vitest";
import { page, userEvent } from "vitest/browser";

test("tabs to each price and stops one price at the other", async () => {
  const group = page.getByRole("group", { name: "Price per night" });
  const lowest = group.getByRole("slider", { name: "Lowest price" });
  const highest = group.getByRole("slider", { name: "Highest price" });
  await expect.element(page.getByText("$120 – $480")).toBeVisible();
  await userEvent.tab();
  await expect.element(lowest).toHaveFocus();
  await userEvent.keyboard("{ArrowRight}");
  await expect.element(page.getByText("$130 – $480")).toBeVisible();
  await userEvent.tab();
  await expect.element(highest).toHaveFocus();
  await userEvent.keyboard("{Home}");
  await expect.element(highest).toHaveValue("130");
  await expect.element(page.getByText("$130", { exact: true })).toBeVisible();
});
