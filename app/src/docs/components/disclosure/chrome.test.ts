import { expect, test } from "vitest";
import { page } from "vitest/browser";

test("keeps the note when delivery instructions are reopened", async () => {
  const button = page.getByRole("button", { name: "Delivery instructions" });
  const note = page.getByLabelText("Note for the driver");

  await button.click();
  await expect.element(button).toHaveAttribute("aria-expanded", "true");
  await note.fill("Please ring the bell.");

  await button.click();
  await expect.element(button).toHaveAttribute("aria-expanded", "false");
  await expect.element(note).not.toBeVisible();

  await button.click();
  await expect.element(note).toBeVisible();
  await expect.element(note).toHaveValue("Please ring the bell.");
});
