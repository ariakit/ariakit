import { expect, test } from "vitest";
import { page } from "vitest/browser";

test("shows one plan at a time in a narrow page", async () => {
  const table = page.getByRole("table", { name: "Compare plans" });
  const business = table.getByRole("columnheader", { name: /^Business/ });
  const free = table.getByRole("columnheader", { name: /^Free/ });
  await page.viewport(1280, 800);
  await expect
    .element(page.getByRole("radiogroup", { name: "Plan" }))
    .not.toBeInTheDocument();
  await expect.element(free).toBeVisible();
  await expect.element(business).toBeVisible();

  // Below a 48rem table width, the radio group picks the plan column.
  await page.viewport(480, 800);
  await expect
    .element(page.getByRole("radio", { name: "Business" }))
    .toBeChecked();
  await expect.element(business).toBeVisible();
  await expect.element(free).not.toBeInTheDocument();

  await page.getByRole("radio", { name: "Free" }).click();
  await expect.element(free).toBeVisible();
  await expect.element(business).not.toBeInTheDocument();
});
