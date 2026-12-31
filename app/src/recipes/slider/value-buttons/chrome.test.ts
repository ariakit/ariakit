import { expect, test } from "vitest";
import { page, userEvent } from "vitest/browser";

test("changes the guests with the buttons and keeps the focus at the limit", async () => {
  const add = page.getByRole("button", { name: "Add a guest" });
  const remove = page.getByRole("button", { name: "Remove a guest" });
  const slider = page.getByRole("slider", { name: "Guests" });
  await add.click();
  await expect.element(slider).toHaveValue("5");
  await expect
    .element(page.getByRole("spinbutton", { name: "Guests" }))
    .toHaveValue(5);
  slider.element().focus();
  await userEvent.keyboard("{Home}{ArrowRight}");
  await expect.element(slider).toHaveValue("2");
  await remove.click();
  await expect.element(slider).toHaveValue("1");
  await expect.element(remove).toHaveAttribute("aria-disabled", "true");
  await expect.element(remove).toHaveFocus();
});
