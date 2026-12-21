import { expect, test } from "vitest";
import { page } from "vitest/browser";

test("exposes each card as a named and described switch", async () => {
  const group = page.getByRole("group", { name: "Channels" });
  const email = group.getByRole("switch", { name: "Email" });
  await expect.element(email).toBeChecked();
  await expect
    .element(email)
    .toHaveAccessibleDescription("A summary of each day");
  await expect
    .element(group.getByRole("switch", { name: "Push" }))
    .not.toBeChecked();
  await expect
    .element(group.getByRole("switch", { name: "Calendar" }))
    .toBeChecked();
});

test("turns a card's switch on and off with a click on the card", async () => {
  const push = page.getByRole("switch", { name: "Push" });
  await page.getByText("Push").click();
  await expect.element(push).toBeChecked();
  await page.getByText("Push").click();
  await expect.element(push).not.toBeChecked();
});
