import { expect, test } from "vitest";
import { page, userEvent } from "vitest/browser";

test("shows the panel of the selected flat tab", async () => {
  await expect
    .element(page.getByRole("tabpanel", { name: "Profile" }))
    .toMatchTextContent("Your name");
  await page.getByRole("tab", { name: "Security" }).click();
  await expect
    .element(page.getByRole("tabpanel", { name: "Security" }))
    .toMatchTextContent("Two-step");
  await userEvent.keyboard("{ArrowRight}");
  await expect
    .element(page.getByRole("tab", { name: "Billing" }))
    .toHaveFocus();
  await expect
    .element(page.getByRole("tabpanel", { name: "Billing" }))
    .toMatchTextContent("plan renews");
});
