import { expect, test } from "vitest";
import { page, userEvent } from "vitest/browser";

const fruits = page.getByRole("tab", { name: "Fruits" });
const vegetables = page.getByRole("tab", { name: "Vegetables" });
const meat = page.getByRole("tab", { name: "Meat" });
const panel = page.getByRole("tabpanel");

test("starts on the default tab and shows the panel of the clicked tab", async () => {
  await expect.element(page.getByRole("tablist")).toHaveAccessibleName();
  await expect.element(vegetables).toHaveAttribute("aria-selected", "true");
  await expect.element(panel).toHaveLength(1);
  await expect.element(panel).toHaveAccessibleName("Vegetables");
  await expect.element(panel).toMatchTextContent(/Carrots/);
  await fruits.click();
  await expect.element(fruits).toHaveAttribute("aria-selected", "true");
  await expect.element(vegetables).toHaveAttribute("aria-selected", "false");
  await expect.element(panel).toHaveLength(1);
  await expect.element(panel).toHaveAccessibleName("Fruits");
  await expect.element(panel).toMatchTextContent(/Apples/);
});

test("selects tabs with the arrow keys and moves to the panel with Tab", async () => {
  await userEvent.tab();
  await expect.element(vegetables).toHaveFocus();
  await userEvent.keyboard("{ArrowRight}");
  await expect.element(meat).toHaveFocus();
  await expect.element(panel).toHaveAccessibleName("Meat");
  await userEvent.keyboard("{ArrowRight}");
  await expect.element(fruits).toHaveFocus();
  await expect.element(panel).toHaveAccessibleName("Fruits");
  await userEvent.keyboard("{End}");
  await expect.element(meat).toHaveFocus();
  await userEvent.tab();
  await expect.element(panel).toHaveFocus();
  await expect.element(panel).toHaveAccessibleName("Meat");
});
