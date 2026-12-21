import { expect, test } from "vitest";
import { cdp, page, userEvent } from "vitest/browser";
import { expectActiveDescendant } from "#app/test-utils/browser.ts";

const input = page.getByRole("combobox");
const apple = page.getByRole("option", { name: "Apple" });
const clearButton = page.getByRole("button", { name: "Clear input" });

test("clear input with mouse", async () => {
  await input.click();
  await expect.element(input).toHaveValue("");
  await expect.element(page.getByRole("listbox")).toBeVisible();
  await apple.click();
  await expect.element(input).toHaveFocus();
  await expect.element(input).toHaveValue("Apple");
  await clearButton.click();
  await expect.element(input).toHaveValue("");
  await expect.element(input).toHaveFocus();
});

test("clear input with mouse after typing", async () => {
  await userEvent.tab();
  await userEvent.keyboard("a");
  await expect.element(input).toHaveValue("a");
  await clearButton.click();
  await expect.element(input).toHaveValue("");
  await expect.element(input).toHaveFocus();
  await expect.element(page.getByRole("listbox")).toBeVisible();
});

test("clear input with keyboard (tab + enter)", async () => {
  await input.click();
  await expect.element(input).toHaveValue("");
  await apple.click();
  await expect.element(input).toHaveFocus();
  await expect.element(input).toHaveValue("Apple");
  await userEvent.tab();
  await userEvent.keyboard("{Enter}");
  await expect.element(input).toHaveValue("");
  await expect.element(input).toHaveFocus();
});

test("clear input with keyboard (tab + space)", async () => {
  await input.click();
  await expect.element(input).toHaveValue("");
  await apple.click();
  await expect.element(input).toHaveFocus();
  await expect.element(input).toHaveValue("Apple");
  await userEvent.tab();
  await userEvent.keyboard(" ");
  await expect.element(input).toHaveValue("");
  await expect.element(input).toHaveFocus();
});

test("clear input with keyboard after typing", async () => {
  await userEvent.tab();
  await userEvent.keyboard("a");
  await expect.element(input).toHaveValue("a");
  await userEvent.tab();
  await userEvent.keyboard("{Enter}");
  await expect.element(input).toHaveValue("");
  await expect.element(input).toHaveFocus();
  await expect.element(page.getByRole("listbox")).toBeVisible();
});

// https://github.com/ariakit/ariakit/issues/1652
test("clear the active option when the input is cleared", async () => {
  await userEvent.tab();
  await userEvent.keyboard("a");
  await userEvent.tab();
  await userEvent.keyboard("{Enter}");
  await expect.element(apple).not.toHaveFocus();
  await expect.element(input).not.toHaveAttribute("aria-activedescendant");
  await userEvent.keyboard("a");
  await clearButton.click();
  await expect.element(apple).not.toHaveFocus();
  await expect.element(input).not.toHaveAttribute("aria-activedescendant");
});

test("composition text", async () => {
  input.element().focus();
  await cdp().send("Input.imeSetComposition", {
    text: "'",
    selectionStart: 1,
    selectionEnd: 1,
  });
  await expect.element(apple).not.toHaveFocus();
  await expect.element(input).not.toHaveAttribute("aria-activedescendant");
  await cdp().send("Input.imeSetComposition", {
    text: "á",
    selectionStart: 1,
    selectionEnd: 1,
  });
  await cdp().send("Input.insertText", { text: "á" });
  await expect.element(input).toHaveValue("á");
  await expectActiveDescendant(apple);
});
