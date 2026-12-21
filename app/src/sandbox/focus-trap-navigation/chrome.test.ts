import { expect, test } from "vitest";
import { page, userEvent } from "vitest/browser";

test("traps and releases focus in a region", async () => {
  const checkbox = page.getByRole("checkbox", { name: "Trap region" });
  page.getByText("Before region").element().focus();
  await userEvent.tab();
  await expect.element(checkbox).toHaveFocus();
  checkbox.element().focus();
  await userEvent.keyboard("{Space}");

  await userEvent.tab();
  await expect
    .element(page.getByRole("button", { name: "Region first" }))
    .toHaveFocus();
  await userEvent.tab();
  await expect
    .element(page.getByRole("button", { name: "Region second" }))
    .toHaveFocus();
  await userEvent.tab();
  await expect
    .element(page.getByRole("textbox", { name: "Region input" }))
    .toHaveFocus();
  await userEvent.tab();
  await expect.element(checkbox).toHaveFocus();

  checkbox.element().focus();
  await userEvent.keyboard("{Space}");
  await userEvent.tab();
  await userEvent.tab();
  await userEvent.tab();
  await userEvent.tab();
  await expect.element(page.getByText("After region")).toHaveFocus();
});

test("traps and releases focus with standalone sentinels", async () => {
  const checkbox = page.getByRole("checkbox", { name: "Trap standalone" });
  page.getByText("Before standalone").element().focus();
  await userEvent.tab();
  await expect.element(checkbox).toHaveFocus();

  await userEvent.tab();
  await expect
    .element(page.getByRole("button", { name: "Standalone button" }))
    .toHaveFocus();
  await userEvent.tab();
  await expect.element(checkbox).toHaveFocus();
  await userEvent.tab();
  await expect
    .element(page.getByRole("button", { name: "Standalone button" }))
    .toHaveFocus();
  await userEvent.tab({ shift: true });
  await expect.element(checkbox).toHaveFocus();
  await userEvent.tab({ shift: true });
  await expect
    .element(page.getByRole("button", { name: "Standalone button" }))
    .toHaveFocus();

  await checkbox.click();
  page.getByRole("button", { name: "Standalone button" }).element().focus();
  await userEvent.tab();
  await expect.element(page.getByText("After standalone")).toHaveFocus();
  await userEvent.tab({ shift: true });
  await expect
    .element(page.getByRole("button", { name: "Standalone button" }))
    .toHaveFocus();
  await userEvent.tab({ shift: true });
  await expect.element(checkbox).toHaveFocus();
  await userEvent.tab({ shift: true });
  await expect.element(page.getByText("Before standalone")).toHaveFocus();
});
