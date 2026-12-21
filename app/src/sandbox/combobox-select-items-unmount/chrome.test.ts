import { expect, test, vi } from "vitest";
import { page, userEvent } from "vitest/browser";
import {
  expectActiveDescendant,
  flushFrames,
} from "#app/test-utils/browser.ts";

const select = page.getByRole("combobox");
const listbox = page.getByRole("listbox");
const apple = page.getByRole("option", { name: "Apple" });
const banana = page.getByRole("option", { name: "Banana" });
const orange = page.getByRole("option", { name: "Orange" });

test("default value", async () => {
  await expect.element(select).toMatchTextContent("Apple");
  await expect.element(select).not.toHaveAttribute("aria-activedescendant");
});

test("click on label", async () => {
  await expect.element(select).not.toHaveFocus();
  await page.getByText("Favorite fruit").click();
  await expect.element(select).toHaveFocus();
  await expect.element(listbox).not.toBeInTheDocument();
});

test("show/hide on click", async () => {
  await expect.element(listbox).not.toBeInTheDocument();
  await select.click();
  await expect.element(listbox).toBeVisible();
  await expect.element(select).toHaveFocus();
  await expectActiveDescendant(apple);
  await expect.element(apple).toHaveAttribute("aria-selected", "true");
  await expect.element(select).toMatchTextContent("Apple");
  await select.click();
  await expect.element(listbox).not.toBeInTheDocument();
  await expect.element(select).toHaveFocus();
  await expect.element(select).toMatchTextContent("Apple");
  await expect.element(select).not.toHaveAttribute("aria-activedescendant");
});

test("show/hide on enter", async () => {
  await userEvent.tab();
  await userEvent.keyboard("{Enter}");
  await expect.element(listbox).toBeVisible();
  await expect.element(select).toHaveFocus();
  await expectActiveDescendant(apple);
  await expect.element(select).toMatchTextContent("Apple");
  await userEvent.keyboard("{Enter}");
  await expect.element(listbox).not.toBeInTheDocument();
  await expect.element(select).toMatchTextContent("Apple");
});

test("show/hide on space", async () => {
  await userEvent.tab();
  await userEvent.keyboard(" ");
  await expect.element(listbox).toBeVisible();
  await expect.element(select).toHaveFocus();
  await expectActiveDescendant(apple);
  await expect.element(select).toMatchTextContent("Apple");
  await userEvent.keyboard(" ");
  await expect.element(listbox).not.toBeInTheDocument();
  await expect.element(select).toMatchTextContent("Apple");
});

test("show on arrow keys", async () => {
  await userEvent.tab();
  await userEvent.keyboard("{ArrowDown}");
  await expect.element(listbox).toBeVisible();
  await expect.element(select).toHaveFocus();
  await expectActiveDescendant(apple);
  await userEvent.keyboard("{Escape}");
  await expect.element(listbox).not.toBeInTheDocument();
  await expect.element(select).toHaveFocus();
  await userEvent.keyboard("{ArrowUp}");
  await expect.element(listbox).toBeVisible();
  await expect.element(select).toHaveFocus();
  await expectActiveDescendant(apple);
});

test("hide on escape", async () => {
  await select.click();
  await expect.element(listbox).toBeVisible();
  await userEvent.keyboard("{Escape}");
  await expect.element(listbox).not.toBeInTheDocument();
});

test("hide on click outside", async () => {
  await select.click();
  await expect.element(listbox).toBeVisible();
  await userEvent.pointer({ coords: { x: 8, y: 8 }, keys: "[MouseLeft]" });
  await expect.element(listbox).not.toBeInTheDocument();
});

test("hide on click on label", async () => {
  await select.click();
  await expect.element(listbox).toBeVisible();
  await page.getByText("Favorite fruit").click();
  await expect.element(select).toHaveFocus();
  await expect.element(listbox).not.toBeInTheDocument();
});

test("navigate through items with keyboard", async () => {
  await userEvent.tab();
  await userEvent.keyboard("{ArrowDown}");
  await expectActiveDescendant(apple);
  await expect.element(apple).toHaveAttribute("aria-selected", "true");
  await userEvent.keyboard("{ArrowDown}");
  await expectActiveDescendant(banana);
  await expect.element(apple).toHaveAttribute("aria-selected", "true");
  await expect.element(banana).toHaveAttribute("aria-selected", "false");
  await userEvent.keyboard("{ArrowDown}");
  await expectActiveDescendant(orange);
  await expect.element(apple).toHaveAttribute("aria-selected", "true");
  await expect.element(orange).toHaveAttribute("aria-selected", "false");
  await userEvent.keyboard("{ArrowUp}");
  await expectActiveDescendant(banana);
  await userEvent.keyboard("{ArrowRight}");
  await expectActiveDescendant(banana);
  await userEvent.keyboard("{ArrowLeft}");
  await expectActiveDescendant(banana);
  await userEvent.keyboard("{End}");
  await expectActiveDescendant(orange);
  await userEvent.keyboard("{ArrowDown}");
  await expectActiveDescendant(orange);
  await userEvent.keyboard("{Home}");
  await expectActiveDescendant(apple);
  await userEvent.keyboard("{ArrowUp}");
  await expectActiveDescendant(apple);
});

test("typeahead open", async () => {
  await userEvent.tab();
  await userEvent.keyboard("{Enter}");
  await userEvent.keyboard("b");
  await expectActiveDescendant(banana);
  await expect.element(apple).toHaveAttribute("aria-selected", "true");
  await expect.element(banana).toHaveAttribute("aria-selected", "false");
  // Start a new search after the 500ms typeahead buffer expires.
  await new Promise((resolve) => setTimeout(resolve, 600));
  await userEvent.keyboard("ora");
  await expectActiveDescendant(orange);
  await expect.element(apple).toHaveAttribute("aria-selected", "true");
  await expect.element(orange).toHaveAttribute("aria-selected", "false");
});

test("typeahead hidden", async () => {
  await userEvent.tab();
  await userEvent.keyboard("g");
  await expect.element(select).toMatchTextContent("Apple");
  await expect.element(listbox).not.toBeInTheDocument();
  // Start a new search after the 500ms typeahead buffer expires.
  await new Promise((resolve) => setTimeout(resolve, 600));
  await userEvent.keyboard("ora");
  await expect.element(select).toMatchTextContent("Orange");
  await expect.element(listbox).not.toBeInTheDocument();
});

test("select with enter", async () => {
  await userEvent.tab();
  await userEvent.keyboard("{Enter}");
  await userEvent.keyboard("{ArrowDown}");
  await userEvent.keyboard("{Enter}");
  await expect.element(select).toMatchTextContent("Banana");
  await expect.element(listbox).not.toBeInTheDocument();
  await userEvent.keyboard("{Enter}");
  await expect.element(listbox).toBeVisible();
  await expectActiveDescendant(banana);
  await expect.element(apple).toHaveAttribute("aria-selected", "false");
  await expect.element(banana).toHaveAttribute("aria-selected", "true");
});

test("select with space", async () => {
  await userEvent.tab();
  await userEvent.keyboard(" ");
  await userEvent.keyboard("{ArrowDown}");
  await userEvent.keyboard("{ArrowDown}");
  await userEvent.keyboard(" ");
  await expect.element(select).toMatchTextContent("Orange");
  await expect.element(listbox).not.toBeInTheDocument();
  await userEvent.keyboard(" ");
  await expect.element(listbox).toBeVisible();
  await expectActiveDescendant(orange);
  await expect.element(apple).toHaveAttribute("aria-selected", "false");
  await expect.element(orange).toHaveAttribute("aria-selected", "true");
});

test("select with click", async () => {
  await select.click();
  await banana.click();
  await expect.element(select).toMatchTextContent("Banana");
  await expect.element(listbox).not.toBeInTheDocument();
  await select.click();
  await expect.element(apple).toHaveAttribute("aria-selected", "false");
  await expect.element(banana).toHaveAttribute("aria-selected", "true");
  const disabled = page.getByRole("option", { name: "Grape" });
  await expect.element(disabled).toHaveAttribute("aria-disabled", "true");
  await disabled.click({ force: true });
  await expect.element(select).toMatchTextContent("Banana");
  await expect.element(listbox).toBeVisible();
  await orange.click();
  await expect.element(select).toMatchTextContent("Orange");
  await expect.element(listbox).not.toBeInTheDocument();
});

test("hover on item", async () => {
  await select.click();
  await banana.hover();
  await expectActiveDescendant(banana);
  await expect.element(select).toMatchTextContent("Apple");
  await expect.element(apple).toHaveAttribute("aria-selected", "true");
  await expect.element(banana).toHaveAttribute("aria-selected", "false");
  // Disabled options have pointer-events: none, so move to the coordinates of
  // the option even though its list receives the pointer.
  await page.getByRole("option", { name: "Grape" }).hover({ force: true });
  await expect.element(banana).not.toHaveFocus();
  await expect
    .element(select)
    .not.toHaveAttribute("aria-activedescendant", banana.element().id);
  await expect.element(select).toHaveFocus();
  await expect.element(select).toMatchTextContent("Apple");
  await expect.element(apple).toHaveAttribute("aria-selected", "true");
});

test("hover on item doesn't scroll the list", async () => {
  using scrollIntoView = vi.spyOn(HTMLElement.prototype, "scrollIntoView");
  await select.click();
  // The scroll that happens when the popup opens spans a few frames, so it has
  // to settle before hovering.
  await flushFrames(4);
  scrollIntoView.mockClear();
  await banana.hover();
  // A scroll request can follow focus on the next positioning pass.
  await flushFrames(4);
  expect(scrollIntoView).not.toHaveBeenCalled();
});
