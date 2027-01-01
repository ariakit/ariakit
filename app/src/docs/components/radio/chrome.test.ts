import { expect, test } from "vitest";
import { page, userEvent } from "vitest/browser";

const group = page.getByRole("radiogroup", { name: "Favorite fruit" });
const apple = group.getByRole("radio", { name: "Apple" });
const orange = group.getByRole("radio", { name: "Orange" });
const watermelon = group.getByRole("radio", { name: "Watermelon" });

test("starts without a pick and keeps only the last one", async () => {
  await expect.element(group.getByRole("radio")).toHaveLength(3);
  await expect.element(apple).not.toBeChecked();
  await expect.element(orange).not.toBeChecked();
  await expect.element(watermelon).not.toBeChecked();
  await apple.click();
  await expect.element(apple).toBeChecked();
  await group.getByText("Orange").click();
  await expect.element(orange).toBeChecked();
  await expect.element(apple).not.toBeChecked();
});

test("checks another option with the arrow keys", async () => {
  await userEvent.tab();
  await expect.element(apple).toHaveFocus();
  await expect.element(apple).not.toBeChecked();
  await userEvent.keyboard(" ");
  await expect.element(apple).toBeChecked();
  await userEvent.keyboard("{ArrowDown}");
  await expect.element(orange).toHaveFocus();
  await expect.element(orange).toBeChecked();
  await userEvent.keyboard("{ArrowUp}{ArrowUp}");
  await expect.element(watermelon).toHaveFocus();
  await expect.element(watermelon).toBeChecked();
  await expect.element(apple).not.toBeChecked();
});
