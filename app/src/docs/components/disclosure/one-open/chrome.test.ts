import { expect, test } from "vitest";
import { page } from "vitest/browser";

test("closes the open section when another one opens", async () => {
  const delivery = page.getByRole("button", { name: /^When does my order/ });
  const returns = page.getByRole("button", { name: /^Can I return/ });
  await expect.element(page.getByRole("heading", { level: 3 })).toHaveLength(3);
  await delivery.click();
  await expect.element(page.getByText(/^Orders arrive/)).toBeVisible();
  await returns.click();
  await expect.element(page.getByText(/^Yes, you have 30 days/)).toBeVisible();
  await expect.element(page.getByText(/^Orders arrive/)).not.toBeVisible();
  await expect.element(delivery).toHaveAttribute("aria-expanded", "false");
  await returns.click();
  await expect.element(returns).toHaveAttribute("aria-expanded", "false");
});

test("turns the chevron of the open section", async () => {
  const delivery = page.getByRole("button", { name: /^When does my order/ });
  const returns = page.getByRole("button", { name: /^Can I return/ });
  const chevron = delivery.getByCss(".ui-disclosure-chevron");
  await expect.element(chevron).toHaveStyle({ rotate: "0deg" });
  await delivery.click();
  await expect.element(chevron).toHaveStyle({ rotate: "180deg" });
  await returns.click();
  await expect.element(chevron).toHaveStyle({ rotate: "0deg" });
});
