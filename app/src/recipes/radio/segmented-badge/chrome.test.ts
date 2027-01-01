import { expect, test } from "vitest";
import { page } from "vitest/browser";

test("reads the badge with its option and shows the price of the period", async () => {
  const group = page.getByRole("radiogroup", { name: "Billing" });
  const status = page.getByRole("status");
  await expect
    .element(group.getByRole("radio", { name: "Yearly Save 20%" }))
    .toBeChecked();
  await expect.element(status).toMatchTextContent("$24 per month");
  await group.getByRole("radio", { name: "Monthly" }).click();
  await expect.element(status).toMatchTextContent("$30 per month");
});
