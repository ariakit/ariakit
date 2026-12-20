import { getWindow } from "@ariakit/utils";
import { expect, test } from "vitest";
import { page, userEvent } from "vitest/browser";
import type { Locator } from "vitest/browser";

function getInput(input: Locator) {
  const element = input.element();
  if (!(element instanceof getWindow(element).HTMLInputElement)) {
    throw new Error("Expected a text input");
  }
  return element;
}

// https://github.com/ariakit/ariakit/issues/6316
test("ToolbarItem input navigates at text boundaries inside iframes", async () => {
  // Keep this isolated from the parent-document control so the test enters the
  // iframe the same way a user would in the reported reproduction.
  const frame = page.frameLocator(
    page.getByCss("iframe[title='Embedded editor']"),
  );
  const input = frame.getByRole("textbox", { name: "Find" });
  const previousItem = frame.getByRole("button", { name: "Bold" });
  const nextItem = frame.getByRole("button", { name: "Italic" });

  await input.click();
  await userEvent.keyboard("hi");
  getInput(input).setSelectionRange(0, 0);

  await userEvent.keyboard("{ArrowRight}");

  await expect.element(input).toHaveFocus();
  await expect.poll(() => getInput(input).selectionStart).toBe(1);

  await userEvent.keyboard("{ArrowRight}");

  await expect.element(input).toHaveFocus();
  await expect.poll(() => getInput(input).selectionStart).toBe(2);

  await userEvent.keyboard("{ArrowRight}");

  await expect.element(nextItem).toHaveFocus();

  input.element().focus();
  getInput(input).setSelectionRange(2, 2);
  await userEvent.keyboard("{ArrowLeft}");

  await expect.element(input).toHaveFocus();
  await expect.poll(() => getInput(input).selectionStart).toBe(1);

  await userEvent.keyboard("{ArrowLeft}");

  await expect.element(input).toHaveFocus();
  await expect.poll(() => getInput(input).selectionStart).toBe(0);

  await userEvent.keyboard("{ArrowLeft}");

  await expect.element(previousItem).toHaveFocus();
});
