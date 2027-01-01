import { expect, test } from "vitest";
import { page, userEvent } from "vitest/browser";

const getItem = (name: string) => page.getByRole("button", { name });

test("has a name and a vertical separator", async () => {
  await expect
    .element(page.getByRole("toolbar", { name: "Editing" }))
    .toHaveAttribute("aria-orientation", "horizontal");
  await expect
    .element(page.getByRole("separator"))
    .toHaveAttribute("aria-orientation", "vertical");
});

test("moves between the items with the arrow keys and skips the disabled one", async () => {
  await userEvent.tab();
  await expect.element(getItem("Undo")).toHaveFocus();
  await userEvent.keyboard("{ArrowRight}");
  await expect.element(getItem("Redo")).toBeDisabled();
  await expect.element(getItem("Copy")).toHaveFocus();
  await userEvent.keyboard("{End}");
  await expect.element(getItem("Paste")).toHaveFocus();
  await userEvent.keyboard("{ArrowRight}");
  await expect.element(getItem("Undo")).toHaveFocus();
});

test("is one stop for the Tab key and keeps its place", async () => {
  await userEvent.tab();
  await userEvent.keyboard("{ArrowRight}");
  await expect.element(getItem("Copy")).toHaveFocus();
  await userEvent.tab();
  await expect
    .poll(() => document.activeElement?.closest("[role=toolbar]"))
    .toBeFalsy();
  await userEvent.tab({ shift: true });
  await expect.element(getItem("Copy")).toHaveFocus();
});
