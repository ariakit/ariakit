import { expect, test } from "vitest";
import { page, userEvent } from "vitest/browser";

test("shows the field after the checkbox only while it is checked", async () => {
  const gift = page.getByRole("checkbox", { name: "This order is a gift" });
  await expect
    .element(gift)
    .toHaveAccessibleDescription("The receipt leaves out the prices");
  await expect
    .element(page.getByRole("textbox", { name: "Gift message" }))
    .not.toBeInTheDocument();
  await gift.click();
  await expect
    .element(page.getByRole("textbox", { name: "Gift message" }))
    .toBeVisible();
  // Focus stays on the checkbox, and Tab moves into the field next.
  await expect.element(gift).toHaveFocus();
  await userEvent.tab();
  await expect
    .element(page.getByRole("textbox", { name: "Gift message" }))
    .toHaveFocus();
  await gift.click();
  await expect
    .element(page.getByRole("textbox", { name: "Gift message" }))
    .not.toBeInTheDocument();
});

test("keeps the typed message when the box is checked again", async () => {
  const gift = page.getByRole("checkbox", { name: "This order is a gift" });
  await gift.click();
  await userEvent.type(
    page.getByRole("textbox", { name: "Gift message" }),
    "Happy birthday",
  );
  await gift.click();
  await gift.click();
  await expect
    .element(page.getByRole("textbox", { name: "Gift message" }))
    .toHaveValue("Happy birthday");
});
