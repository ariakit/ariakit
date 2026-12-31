import { expect, test } from "vitest";
import { page, userEvent } from "vitest/browser";

test("changes the value with the keyboard and shows it with its unit", async () => {
  const slider = page.getByRole("slider", { name: "Opacity" });
  await userEvent.tab();
  await expect.element(slider).toHaveFocus();
  await userEvent.keyboard("{ArrowRight}");
  await expect.element(slider).toHaveValue("61");
  await expect.element(slider).toHaveAttribute("aria-valuetext", "61%");
  await expect.element(page.getByText("61%")).toBeVisible();
  await userEvent.keyboard("{End}");
  await expect.element(page.getByText("100%")).toBeVisible();
});
