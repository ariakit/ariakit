import { assert, expect, test } from "vitest";
import { page, userEvent } from "vitest/browser";

test("extends the inline completion with Shift+ArrowLeft before replacement", async () => {
  const combobox = page.getByRole("combobox");
  await combobox.click();
  await userEvent.keyboard("ap");
  await expect.element(combobox).toHaveValue("apple");
  // Mac selections can have no direction until a Shift+Arrow moves an edge.
  const input = combobox.element();
  assert.instanceOf(input, HTMLInputElement);
  await expect
    .poll(() => [
      input.selectionStart,
      input.selectionEnd,
      input.selectionDirection,
    ])
    .toEqual([2, 5, "none"]);

  await userEvent.keyboard("{Shift>}{ArrowRight}{/Shift}");
  await userEvent.keyboard("{Shift>}{ArrowLeft}{/Shift}");
  await userEvent.keyboard("X");

  await expect.element(combobox).toHaveValue("aX");
});
