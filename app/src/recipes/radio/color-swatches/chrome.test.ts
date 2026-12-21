import { expect, test } from "vitest";
import { page, userEvent } from "vitest/browser";

test("names the color group with the picked color", async () => {
  await expect
    .element(
      page
        .getByRole("radiogroup", { name: "Color: Sage" })
        .getByRole("radio", { name: "Sage" }),
    )
    .toBeChecked();
  // The swatches have no text, so the keyboard picks the next color.
  await userEvent.tab();
  await expect.element(page.getByRole("radio", { name: "Sage" })).toHaveFocus();
  await userEvent.keyboard("{ArrowRight}");
  await expect
    .element(
      page
        .getByRole("radiogroup", { name: "Color: Navy" })
        .getByRole("radio", { name: "Navy" }),
    )
    .toBeChecked();
});

test("leaves the size group with one Tab press", async () => {
  await page.getByRole("radiogroup", { name: "Size" }).getByText("M").click();
  await expect.element(page.getByRole("radio", { name: "M" })).toHaveFocus();
  await userEvent.tab();
  await expect
    .element(page.getByRole("button", { name: "Add Sage jacket, size M" }))
    .toHaveFocus();
});

test("tells that a size is sold out and adds the picked size", async () => {
  const sizes = page.getByRole("radiogroup", { name: "Size" });
  const soldOut = sizes.getByRole("radio", { name: "XL" });
  await expect.element(soldOut).toBeDisabled();
  await expect
    .element(soldOut)
    .toHaveAccessibleDescription("Sold out. Back on 20 November.");
  await expect
    .element(page.getByRole("button", { name: "Select a size" }))
    .toBeDisabled();
  await sizes.getByText("M").click();
  await expect
    .element(page.getByRole("button", { name: "Add Sage jacket, size M" }))
    .toBeEnabled();
});

test("shows when a sold-out size comes back on hover", async () => {
  await page.getByRole("radiogroup", { name: "Size" }).getByText("XL").hover();
  await expect
    .element(
      page.getByRole("tooltip", { name: "Sold out. Back on 20 November." }),
    )
    .toBeVisible();
});
