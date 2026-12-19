import { expect, test } from "vitest";
import { page, userEvent } from "vitest/browser";
import { addStyle, expectActiveDescendant } from "#app/test-utils/browser.ts";

const input = page.getByRole("combobox");
const dialog = page.getByRole("dialog", { name: "Pages" });
const guide = page.getByRole("tab", { name: "Guide 6" });
const examples = page.getByRole("tab", { name: "Examples 31" });
const components = page.getByRole("tab", { name: "Components 16" });
const buttonOption = page.getByRole("option", { name: "Button" });
const selectOption = page.getByRole("option", { name: "Select" });

test("open popover with components tab initially selected, but not active", async () => {
  await page.getByRole("combobox", { name: "Search pages" }).click();
  await expect.element(dialog).toBeVisible();
  await expect.element(input).toHaveAttribute("data-active-item");
  await expect
    .element(page.getByRole("tab", { name: "All 53" }))
    .toHaveAttribute("aria-selected", "false");
  await expect.element(guide).toHaveAttribute("aria-selected", "false");
  await expect.element(examples).toHaveAttribute("aria-selected", "false");
  await expect.element(components).toHaveAttribute("aria-selected", "true");
  await expect.element(components).not.toHaveFocus();
  await expect
    .element(input)
    .not.toHaveAttribute("aria-activedescendant", components.element().id);
  await expect.element(components).not.toHaveAttribute("data-active-item");
  await expect
    .element(page.getByRole("tabpanel", { name: "All 53" }))
    .not.toBeInTheDocument();
  await expect
    .element(page.getByRole("tabpanel", { name: "Guide 6" }))
    .not.toBeInTheDocument();
  await expect
    .element(page.getByRole("tabpanel", { name: "Examples 31" }))
    .not.toBeInTheDocument();
  await expect
    .element(page.getByRole("tabpanel", { name: "Components 16" }))
    .toBeVisible();
  await expect.element(buttonOption).toBeVisible();
  await expect.element(buttonOption).not.toHaveFocus();
  await expect
    .element(input)
    .not.toHaveAttribute("aria-activedescendant", buttonOption.element().id);
  await expect.element(buttonOption).not.toHaveAttribute("data-active-item");
});

test("move through items and tabs with the keyboard", async () => {
  await userEvent.tab();
  await expect.element(dialog).not.toBeInTheDocument();
  await userEvent.keyboard("{ArrowDown}");
  await expect.element(dialog).toBeVisible();
  await expect.element(input).toHaveAttribute("data-active-item");
  await expect.element(components).toHaveAttribute("aria-selected", "true");
  await expect.element(components).not.toHaveFocus();
  await expect
    .element(input)
    .not.toHaveAttribute("aria-activedescendant", components.element().id);
  await expect.element(components).not.toHaveAttribute("data-active-item");
  await userEvent.keyboard("{ArrowDown}");
  await expectActiveDescendant(components);
  await expect.element(components).toHaveAttribute("data-active-item");
  await expect.element(input).not.toHaveAttribute("data-active-item");
  await expect.element(input).toHaveFocus();
  await userEvent.keyboard("{ArrowRight}");
  await expect.element(components).not.toHaveFocus();
  await expect
    .element(input)
    .not.toHaveAttribute("aria-activedescendant", components.element().id);
  await expect.element(components).not.toHaveAttribute("data-active-item");
  await expect.element(components).toHaveAttribute("aria-selected", "false");
  await expectActiveDescendant(examples);
  await expect.element(examples).toHaveAttribute("data-active-item");
  await expect.element(examples).toHaveAttribute("aria-selected", "true");
  await userEvent.keyboard("{ArrowRight}");
  await expect.element(input).toHaveFocus();
  await expectActiveDescendant(page.getByRole("tab", { name: "All 53" }));
  // The tab changes before its items render in a React transition.
  await expect.element(page.getByRole("option")).toHaveLength(53);
  await userEvent.keyboard("{ArrowDown}");
  await expectActiveDescendant(
    page.getByRole("option", { name: "Animated Combobox" }),
  );
  await userEvent.keyboard("{ArrowDown}");
  await expect.element(input).toHaveFocus();
  await expectActiveDescendant(
    page.getByRole("option", { name: "Animated Dialog" }),
  );
  await userEvent.keyboard("{End}");
  await expectActiveDescendant(examples);
  await expect
    .element(page.getByRole("option", { name: "Animated Combobox" }))
    .toBeVisible();
  await userEvent.keyboard("{ArrowDown}");
  await expectActiveDescendant(
    page.getByRole("option", { name: "Animated Combobox" }),
  );
  await userEvent.keyboard("{ArrowLeft}");
  await expectActiveDescendant(components);
});

test("move through items and tabs with a mouse", async () => {
  await page.getByRole("button", { name: "Show popup" }).click();
  await expect.element(input).toHaveFocus();
  await expect.element(input).toHaveAttribute("data-active-item");
  await buttonOption.hover();
  await expect.element(buttonOption).toHaveAttribute("data-active-item");
  await guide.hover();
  await expect.element(buttonOption).toHaveAttribute("data-active-item");
  await expectActiveDescendant(buttonOption);
  await guide.click();
  await expect.element(guide).toHaveAttribute("aria-selected", "true");
  await expect.element(buttonOption).not.toBeInTheDocument();
});

test("filter items and change tabs", async () => {
  await input.click();
  await userEvent.keyboard("se");
  await expectActiveDescendant(selectOption);
  await expect.element(input).toHaveProperty("selectionStart", 2);

  await userEvent.keyboard("{ArrowLeft}");
  await expect.element(input).toHaveFocus();
  await expect.element(input).toHaveProperty("selectionStart", 2);
  await expect
    .element(page.getByRole("tab", { name: "Guide 2" }))
    .toHaveAttribute("aria-selected", "true");
  const result = page.getByRole("option", { name: "Component stores" });
  await expect.element(result).toBeVisible();
  await expect.element(result).not.toHaveFocus();

  // TODO: Guide 2 should keep virtual focus. Home should move to the first tab
  // and leave the caret at position 2.
  // https://github.com/ariakit/ariakit/issues/8929
  await expect.element(input).not.toHaveAttribute("aria-activedescendant");
  await userEvent.keyboard("{Home}");
  await expect.element(input).toHaveProperty("selectionStart", 0);
});

test("keeps virtual focus on the tab after a synchronous key event", async () => {
  await input.click();
  await userEvent.keyboard("se");
  await expectActiveDescendant(selectOption);

  // Chromium can run auto-select between capture and bubble for a native
  // ArrowLeft. Dispatch it synchronously to also cover the case where the
  // combobox handles the key before the new results arrive.
  const arrowLeft = new KeyboardEvent("keydown", {
    key: "ArrowLeft",
    bubbles: true,
    cancelable: true,
  });
  input.element().dispatchEvent(arrowLeft);
  expect(arrowLeft.defaultPrevented).toBe(true);
  await expect.element(input).toHaveProperty("selectionStart", 2);
  const result = page.getByRole("option", { name: "Component stores" });
  await expect.element(result).toBeVisible();
  await expectActiveDescendant(page.getByRole("tab", { name: "Guide 2" }));
  await expect.element(result).not.toHaveFocus();
  await userEvent.keyboard("{Home}");
  await expect.element(input).toHaveProperty("selectionStart", 2);
});

test("filter items until there are no results and change tabs", async () => {
  await input.click();
  await guide.click();
  await userEvent.keyboard("abc");
  await expectActiveDescendant(page.getByRole("tab", { name: "Guide 0" }));
  await expect
    .element(page.getByRole("tab", { name: "Guide 0" }))
    .toHaveAttribute("aria-selected", "true");
  await expect
    .element(page.getByRole("tab", { name: "Guide 0" }))
    .toHaveAttribute("data-active-item");
  await expect
    .element(page.getByRole("tabpanel", { name: "Guide 0" }))
    .toBeVisible();
  await expect
    .element(page.getByText('No pages found for "abc"'))
    .toBeVisible();
  await userEvent.keyboard("{ArrowLeft}");
  await expect
    .element(page.getByRole("tab", { name: "Guide 0" }))
    .toBeDisabled();
  await expect
    .element(page.getByRole("tab", { name: "All 5" }))
    .toHaveAttribute("aria-selected", "true");
  await expectActiveDescendant(page.getByRole("tab", { name: "All 5" }));
  await expect
    .element(page.getByRole("option", { name: "Tab with React Router" }))
    .not.toHaveFocus();
  await expect
    .element(input)
    .not.toHaveAttribute(
      "aria-activedescendant",
      page.getByRole("option", { name: "Tab with React Router" }).element().id,
    );
  await userEvent.keyboard("{ArrowRight}");
  await expect
    .element(page.getByRole("tab", { name: "Examples 5" }))
    .toHaveAttribute("aria-selected", "true");
  await expectActiveDescendant(page.getByRole("tab", { name: "Examples 5" }));
  await expect
    .element(page.getByRole("option", { name: "Tab with React Router" }))
    .not.toHaveFocus();
  await expect
    .element(input)
    .not.toHaveAttribute(
      "aria-activedescendant",
      page.getByRole("option", { name: "Tab with React Router" }).element().id,
    );
});

test("clear input with keyboard", async () => {
  await userEvent.tab();
  await userEvent.keyboard("se");
  await expectActiveDescendant(selectOption);
  await userEvent.tab();
  await expect
    .element(page.getByRole("button", { name: "Clear input" }))
    .toHaveFocus();
  await expect.element(input).not.toHaveFocus();
  await userEvent.keyboard("{Enter}");
  await expect.element(input).toHaveFocus();
  await expect.element(input).toHaveAttribute("data-active-item");
  await expect.element(input).toHaveValue("");
});

test("clear input with mouse", async () => {
  // Without a layout stylesheet the popup covers the clear button.
  addStyle(".combobox-wrapper { display: flex }");
  await input.click();
  await userEvent.keyboard("se");
  await expectActiveDescendant(selectOption);
  await page.getByRole("button", { name: "Clear input" }).click();
  await expect.element(input).toHaveFocus();
  await expect.element(input).toHaveAttribute("data-active-item");
  await expect.element(input).toHaveValue("");
});

test("open the popover with arrow down after switching tabs", async () => {
  await input.click();
  await expect.element(dialog).toBeVisible();
  await userEvent.keyboard("{ArrowDown}");
  await expectActiveDescendant(components);
  await userEvent.keyboard("{ArrowDown}");
  await expectActiveDescendant(buttonOption);
  await userEvent.keyboard("{ArrowRight}");
  await expectActiveDescendant(examples);
  await userEvent.keyboard("{Escape}");
  await expect.element(input).toHaveAttribute("data-active-item");
  await expect.element(dialog).not.toBeInTheDocument();
  await userEvent.keyboard("{ArrowDown}");
  await expect.element(dialog).toBeVisible();
  await expect
    .element(page.getByRole("tabpanel", { name: "Components 16" }))
    .toBeVisible();
  await userEvent.keyboard("{ArrowDown}");
  await expectActiveDescendant(components);
});
