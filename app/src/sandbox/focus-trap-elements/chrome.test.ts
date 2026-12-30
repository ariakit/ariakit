import { expect, test } from "vitest";
import { page, userEvent } from "vitest/browser";

test("focus trap elements participate in tab order", async () => {
  const group = page.getByRole("group", { name: "trap" });
  group.getByText("Start").element().focus();
  await userEvent.tab();
  await expect.element(group.getByText("Before")).toHaveFocus();
  await userEvent.tab();
  await expect.element(group.getByText("Trap")).toHaveFocus();
  await userEvent.tab();
  await expect.element(group.getByText("After")).toHaveFocus();
});

test("focus trap elements can redirect focus", async () => {
  const group = page.getByRole("group", { name: "redirect" });
  group.getByText("Start").element().focus();
  await userEvent.tab();
  await expect.element(group.getByText("Before")).toHaveFocus();
  await userEvent.tab();
  await expect.element(group.getByText("Focus target")).toHaveFocus();
  await userEvent.tab({ shift: true });
  await expect.element(group.getByText("Skip")).toHaveFocus();
  await userEvent.tab({ shift: true });
  await expect.element(group.getByText("Focus target")).toHaveFocus();
});
