import { expect, test } from "vitest";
import { page, userEvent } from "vitest/browser";
import type { Locator } from "vitest/browser";

function getInput(input: Locator) {
  const element = input.element();
  if (!(element instanceof HTMLInputElement)) {
    throw new Error("Expected a text input");
  }
  return element;
}

// Reproduces https://github.com/ariakit/ariakit/issues/6300
for (const key of ["Backspace", "Delete"]) {
  test(`keeps focus in the field after ${key} on an empty container field`, async () => {
    const container = page.getByRole("group", { name: "Empty font family" });
    const input = page.getByRole("textbox", { name: "Empty font family" });

    page
      .getByRole("button", { name: "Before empty toolbar" })
      .element()
      .focus();
    await userEvent.tab();

    await expect.element(container).toHaveFocus();
    await userEvent.keyboard(`{${key}}`);
    await expect.element(input).toHaveFocus();

    await userEvent.keyboard("a");

    await expect.element(input).toHaveValue("a");
    await expect.element(input).toHaveFocus();
  });
}

test("ToolbarContainer keeps its inner input out of the tab order until opened", async () => {
  const container = page.getByRole("group", { name: "Font family" });
  const input = page.getByRole("textbox", { name: "Font family" });

  page.getByRole("button", { name: "Before filled toolbar" }).element().focus();
  await userEvent.tab();

  await expect.element(container).toHaveFocus();
  await expect.element(input).not.toHaveFocus();

  await userEvent.keyboard("a");
  await expect.element(input).toHaveFocus();

  await userEvent.keyboard("{Escape}");
  await expect.element(container).toHaveFocus();

  await userEvent.keyboard("{Enter}");
  await expect.element(input).toHaveFocus();

  await userEvent.keyboard("{Enter}");
  await expect.element(container).toHaveFocus();
});

test("ToolbarItem rendered as input navigates only at text boundaries", async () => {
  const container = page.getByRole("group", { name: "Font family" });
  const input = page.getByRole("textbox", { name: "Text size" });
  const apply = page.getByRole("button", { name: "Apply" });

  input.element().focus();
  getInput(input).setSelectionRange(1, 1);

  await userEvent.keyboard("{ArrowRight}");

  await expect.element(input).toHaveFocus();
  await expect.poll(() => getInput(input).selectionStart).toBe(2);

  const end = getInput(input).value.length;
  getInput(input).setSelectionRange(end, end);
  await userEvent.keyboard("{ArrowRight}");

  await expect.element(apply).toHaveFocus();

  input.element().focus();
  getInput(input).setSelectionRange(1, 1);

  await userEvent.keyboard("{ArrowLeft}");

  await expect.element(input).toHaveFocus();
  await expect.poll(() => getInput(input).selectionStart).toBe(0);

  getInput(input).setSelectionRange(0, 0);
  await userEvent.keyboard("{ArrowLeft}");

  await expect.element(container).toHaveFocus();
});
