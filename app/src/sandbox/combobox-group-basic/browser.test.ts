import { expect, onTestFinished, test } from "vitest";
import { page, userEvent } from "vitest/browser";

const combobox = page.getByRole("combobox");
const listbox = page.getByRole("listbox");

test("replaces the adjusted selection after reversing Shift+Arrow", async () => {
  await combobox.click();
  await userEvent.keyboard("applx");
  await expect.element(page.getByText("No results found")).toBeVisible();
  await expect.element(combobox).toHaveValue("applx");
  await userEvent.keyboard("{Shift>}{ArrowLeft}{/Shift}");
  await userEvent.keyboard("{Shift>}{ArrowLeft}{/Shift}");
  await userEvent.keyboard("{Shift>}{ArrowRight}{/Shift}");

  await userEvent.keyboard("e");

  await expect.element(combobox).toHaveValue("apple");
});

test("maintain completion string while typing", async () => {
  await combobox.click();
  await userEvent.keyboard("av");
  await expect.element(combobox).toHaveValue("avocado");
  await expect.element(combobox).toHaveSelection("ocado");
  await userEvent.keyboard("o");
  await expect.element(combobox).toHaveValue("avocado");
  await expect.element(combobox).toHaveSelection("cado");
  await userEvent.keyboard("ca");
  await expect.element(combobox).toHaveValue("avocado");
  await expect.element(combobox).toHaveSelection("do");
  await userEvent.keyboard("o");
  await expect.element(combobox).toHaveValue("avocao");
  await expect.element(combobox).not.toHaveSelection();
  await expect
    .element(page.getByRole("option", { name: "Avocado" }))
    .toBeVisible();
  await expect
    .element(page.getByRole("option", { name: "Avocado" }))
    .toHaveAttribute("data-active-item");
});

test("do not scroll when hovering over an item", async () => {
  await combobox.click();
  await listbox.click({ position: { x: 2, y: 2 } });
  listbox.element().scrollTo({ top: 100 });
  expect(listbox.element().scrollTop).toBe(100);
  await listbox.hover({ position: { x: 40, y: 10 } });
  expect(listbox.element().scrollTop).toBe(100);
});

test("do not scroll when opening the popover by typing", async () => {
  window.scrollTo({ top: 100 });
  await userEvent.tab();
  await userEvent.keyboard("a");
  await expect.element(listbox).toBeVisible();
  expect(window.scrollY).toBe(100);
});

function addTabTarget() {
  const target = document.createElement("div");
  target.tabIndex = 0;
  document.body.append(target);
  onTestFinished(() => target.remove());
}

test("set value on tab", async () => {
  addTabTarget();
  await userEvent.tab();
  await expect.element(combobox).toHaveFocus();
  await userEvent.keyboard("a");
  await expect.element(listbox).toBeVisible();
  await expect.element(combobox).toHaveValue("apple");
  await expect.element(combobox).toHaveSelection("pple");
  await userEvent.tab();
  await expect.element(combobox).not.toHaveFocus();
  await expect.element(listbox).not.toBeInTheDocument();
  await expect.element(combobox).toHaveValue("apple");
});

test("set value on tab after moving to another item", async () => {
  addTabTarget();
  await combobox.click();
  await userEvent.keyboard("ap");
  await expect.element(combobox).toHaveValue("apple");
  await expect.element(combobox).toHaveSelection("ple");
  await expect
    .element(page.getByRole("option", { name: "Avocado" }))
    .toHaveLength(0);
  combobox.element().focus();
  await userEvent.keyboard("{ArrowDown}");
  await expect
    .element(page.getByRole("option", { name: "Grape" }))
    .toHaveAttribute("data-active-item");
  combobox.element().focus();
  await userEvent.keyboard("{ArrowDown}");
  await expect
    .element(page.getByRole("option", { name: "Papaya" }))
    .toHaveAttribute("data-active-item");
  await expect.element(combobox).toHaveValue("Papaya");
  await userEvent.tab();
  await expect.element(combobox).not.toHaveFocus();
  await expect.element(listbox).not.toBeInTheDocument();
  await expect.element(combobox).toHaveValue("Papaya");
});

test("set value on click outside", async () => {
  await combobox.click();
  await userEvent.keyboard("co");
  await expect.element(combobox).toHaveValue("coconut");
  await expect.element(combobox).toHaveSelection("conut");
  await userEvent.keyboard("{ArrowDown}");
  await expect.element(combobox).toHaveValue("Avocado");
  await userEvent.pointer({ coords: { x: 10, y: 10 } });
  await userEvent.pointer("[MouseLeft>]");
  await expect.element(combobox).toHaveValue("Avocado");
  await expect.element(listbox).toBeVisible();
  await expect.element(page.getByRole("option")).toHaveLength(1);
  await userEvent.pointer("[/MouseLeft]");
  await expect.element(listbox).not.toBeInTheDocument();
});

test("keep caret position when typing", async () => {
  await combobox.click();
  await userEvent.keyboard("ap");
  await expect.element(combobox).toHaveSelection("ple");
  await userEvent.keyboard("{ArrowLeft}");
  await userEvent.keyboard("pp");
  await expect.element(combobox).toHaveValue("apppple");
});

test(
  "keep first item auto selected when holding backspace down",
  { retry: 0 },
  async () => {
    await combobox.click();
    await userEvent.keyboard("coco{Backspace>7/}");
    await expect
      .element(page.getByRole("option", { name: "Apple" }))
      .toHaveAttribute("data-active-item");
  },
);
