import { expect, test } from "vitest";
import { page, userEvent } from "vitest/browser";

test("tabs to the checked segment and checks the next one with an arrow key", async () => {
  await userEvent.tab();
  await expect.element(page.getByRole("radio", { name: "Bike" })).toHaveFocus();
  await userEvent.keyboard("{ArrowRight}");
  await expect.element(page.getByRole("radio", { name: "Walk" })).toHaveFocus();
  await expect.element(page.getByRole("radio", { name: "Walk" })).toBeChecked();
  await expect
    .element(page.getByRole("radio", { name: "Bike" }))
    .not.toBeChecked();
});

test("checks a segment on click and shows its time", async () => {
  const group = page.getByRole("radiogroup", { name: "Way to travel" });
  const status = page.getByRole("status");
  await expect.element(status).toMatchTextContent("19 min");
  await group.getByRole("radio", { name: "Drive" }).click();
  await expect
    .element(group.getByRole("radio", { name: "Drive" }))
    .toBeChecked();
  await expect.element(status).toMatchTextContent("14 min");
});
