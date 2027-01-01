import { expect, test } from "vitest";
import { page, userEvent } from "vitest/browser";

test("is a checkbox that changes with Enter as well as Space", async () => {
  const checkbox = page.getByRole("checkbox", { name: "Wrap lines" });
  const check = checkbox.getByCss("svg");
  expect(checkbox.element().tagName).toBe("BUTTON");
  await expect.element(checkbox).toBeChecked();
  await expect.element(check).toBeVisible();
  await userEvent.tab();
  await userEvent.keyboard("{Enter}");
  await expect.element(checkbox).not.toBeChecked();
  await expect.element(check).not.toBeInTheDocument();
  await userEvent.keyboard(" ");
  await expect.element(checkbox).toBeChecked();
});
