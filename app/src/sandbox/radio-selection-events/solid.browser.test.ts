import { expect, test } from "vitest";
import { page, userEvent } from "vitest/browser";

test("keeps the original radio checked until the upgrade is confirmed", async () => {
  const standard = page.getByRole("radio", { name: "Standard" });
  const express = page.getByRole("radio", { name: "Express" });
  const cost = page.getByRole("status", { name: "Shipping cost" });
  const confirm = page.getByRole("button", { name: "Confirm $5 upgrade" });

  await expect.element(standard).toBeChecked();
  await expect.element(standard).toHaveProperty("value", "0");
  await express.click();
  await expect.element(confirm).toBeVisible();
  await expect.element(standard).toBeChecked();
  await expect.element(express).not.toBeChecked();
  await expect.element(cost).toHaveTextContent("$0");

  await confirm.click();
  await expect.element(express).toBeChecked();
  await expect.element(standard).not.toBeChecked();
  await expect.element(cost).toHaveTextContent("$5");
  await expect.element(confirm).not.toBeInTheDocument();

  await express.click();
  await userEvent.keyboard("{ArrowRight}");
  await expect.element(standard).toHaveFocus();
  await expect.element(standard).toBeChecked();
  await expect.element(cost).toHaveTextContent("$0");
});
