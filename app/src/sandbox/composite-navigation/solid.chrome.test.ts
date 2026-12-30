import { expect, test } from "vitest";
import { page, userEvent } from "vitest/browser";

test("the color group keeps its label and positions when stacked", async () => {
  const colors = page.getByRole("group", { name: "Colors" });
  const lime = colors.getByRole("button", { name: "Lime" });
  const separator = colors.getByRole("separator");
  await expect.element(lime).toHaveAttribute("aria-posinset", "4");
  await expect.element(lime).toHaveAttribute("aria-setsize", "7");
  await expect
    .element(separator)
    .toHaveAttribute("aria-orientation", "vertical");
  await page.getByRole("button", { name: "Stack colors" }).click();
  await expect
    .element(separator)
    .toHaveAttribute("aria-orientation", "horizontal");
  await expect.element(lime).toHaveAttribute("aria-posinset", "4");
});

test("navigation follows changes to disabled colors and their focusability", async () => {
  const colors = page.getByRole("group", { name: "Colors" });
  const red = colors.getByRole("button", { name: "Red" });
  const blue = colors.getByRole("button", { name: "Blue" });
  const lime = colors.getByRole("button", { name: "Lime" });
  const toggle = page.getByRole("button", {
    name: "Toggle focus on disabled colors",
  });
  const move = async () => {
    await red.click();
    await userEvent.keyboard("{ArrowRight}");
  };
  await move();
  await expect.element(blue).toHaveFocus();
  await toggle.click();
  await move();
  await expect.element(lime).toHaveFocus();
  await expect.element(lime).toHaveAttribute("aria-disabled", "true");
  await toggle.click();
  await move();
  await expect.element(blue).toHaveFocus();
  await page.getByRole("button", { name: "Enable lime" }).click();
  await move();
  await expect.element(lime).toHaveFocus();
  await expect.element(red).toHaveAttribute("tabindex", "-1");
  await expect.element(lime).toHaveProperty("tabIndex", 0);
});
