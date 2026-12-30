import { expect, test } from "vitest";
import { page } from "vitest/browser";

test("opens the details with the button or a click on the row", async () => {
  const button = page.getByRole("button", { name: "Details of 8f3a2c1" });
  const detailsId = button.element().getAttribute("aria-controls");
  const details = page.getByCss(`[id="${detailsId}"]`);
  await expect
    .element(page.getByRole("button", { name: "Details of d41b9e7" }))
    .toHaveAttribute("aria-expanded", "true");
  await expect.element(button).toHaveAttribute("aria-expanded", "false");
  await expect.element(details).not.toBeVisible();

  // The row clicks its button but doesn't focus it, so a mouse click doesn't
  // show the focus ring of the button.
  await page.getByText("Add delivery window to the order summary").click();
  await expect.element(button).toHaveAttribute("aria-expanded", "true");
  await expect.element(details).toBeVisible();
  await expect.element(details).toMatchTextContent("Install dependencies");
  await expect.element(button).not.toHaveFocus();

  await button.click();
  await expect.element(button).toHaveAttribute("aria-expanded", "false");
  await expect.element(details).not.toBeVisible();
});

test("follows the commit link without toggling the row", async () => {
  await page.getByRole("link", { name: "8f3a2c1" }).click();
  await expect.poll(() => location.href).toMatch(/#8f3a2c1$/);
  await expect
    .element(page.getByRole("button", { name: "Details of 8f3a2c1" }))
    .toHaveAttribute("aria-expanded", "false");
});
