import { expect, test } from "vitest";
import { cdp, page, userEvent } from "vitest/browser";
import { expectActiveDescendant } from "#app/test-utils/browser.ts";

const combobox = page.getByRole("combobox");
const apple = page.getByRole("option", { name: "Apple" });

async function completeApple() {
  await userEvent.tab();
  await userEvent.keyboard("a");
  await expect.element(combobox).toHaveValue("apple");
  await expect.element(combobox).toHaveSelection("pple");
  // The unfiltered list also starts with Apple. Wait for useDeferredValue to
  // remove non-matches before navigating the filtered list.
  await expect
    .element(page.getByRole("option", { name: "Cherry" }))
    .not.toBeInTheDocument();
  await expectActiveDescendant(apple);
}

test("auto select with inline autocomplete on typing", async () => {
  await completeApple();
  await userEvent.keyboard("{ArrowDown}");
  await expect.element(combobox).toHaveValue("Avocado");
  await expect.element(combobox).not.toHaveSelection();
  await userEvent.keyboard("{ArrowUp}");
  await expect.element(combobox).toHaveValue("apple");
  await expect.element(combobox).toHaveSelection("pple");
  await userEvent.keyboard("e");
  await expect.element(combobox).toHaveValue("ae");
  await expect.element(combobox).not.toHaveSelection();
  await userEvent.keyboard("{Backspace}{Backspace}v");
  await expect.element(combobox).toHaveValue("vodka");
  await expect.element(combobox).toHaveSelection("odka");
  await userEvent.keyboard("{Backspace}o");
  await expect.element(combobox).toHaveValue("vodka");
  await expect.element(combobox).toHaveSelection("dka");
});

test("auto select with inline autocomplete on arrow down", async () => {
  await userEvent.tab();
  await userEvent.keyboard("{ArrowDown}");
  await userEvent.keyboard("{ArrowDown}");
  await expect.element(combobox).toHaveValue("Apple");
  await expect.element(combobox).toHaveSelection("Apple");
  await userEvent.keyboard("{ArrowDown}");
  await expect.element(combobox).toHaveValue("Avocado");
  await expect.element(combobox).not.toHaveSelection();
  await userEvent.keyboard("{ArrowUp}");
  await expect.element(combobox).toHaveValue("Apple");
});

test("auto select with inline autocomplete on typing + arrow down", async () => {
  await userEvent.tab();
  await userEvent.keyboard("av");
  await expect.element(combobox).toHaveValue("avocado");
  await expect.element(combobox).toHaveSelection("ocado");
  await userEvent.keyboard("{Backspace}");
  await expect.element(combobox).toHaveValue("av");
  await expectActiveDescendant(page.getByRole("option", { name: "Avocado" }));
  await expect.element(combobox).not.toHaveSelection();
  await userEvent.keyboard("{Backspace}");
  await expect.element(combobox).toHaveValue("a");
  await expectActiveDescendant(apple);
  await expect.element(combobox).not.toHaveSelection();
  await userEvent.keyboard("{ArrowDown}");
  await expect.element(combobox).toHaveValue("Avocado");
  await expectActiveDescendant(page.getByRole("option", { name: "Avocado" }));
  await expect.element(combobox).not.toHaveSelection();
  for (const _ of "Avocado") {
    await userEvent.keyboard("{Shift>}{ArrowLeft}{/Shift}");
  }
  await userEvent.keyboard("p");
  await expect.element(combobox).toHaveValue("papaya");
  await expectActiveDescendant(page.getByRole("option", { name: "Papaya" }));
  await expect.element(combobox).toHaveSelection("apaya");
  await userEvent.keyboard("{Backspace}");
  await userEvent.keyboard("{ArrowLeft}");
  await userEvent.keyboard("a");
  await expect.element(combobox).toHaveValue("ap");
  await expectActiveDescendant(apple);
  await expect.element(combobox).not.toHaveSelection();
  await userEvent.keyboard("{ArrowRight}");
  await userEvent.keyboard("p");
  await expect.element(combobox).toHaveValue("apple");
  await expectActiveDescendant(apple);
  await expect.element(combobox).toHaveSelection("le");
});

test("blur input after autocomplete", async () => {
  await completeApple();
  await userEvent.keyboard("{ArrowDown}");
  await expect.element(combobox).toHaveValue("Avocado");
  await userEvent.pointer({ coords: { x: 8, y: 8 }, keys: "[MouseLeft]" });
  await userEvent.pointer({ coords: { x: 8, y: 8 }, keys: "[MouseLeft]" });
  await expect.element(combobox).toHaveValue("Avocado");
});

test("autocomplete on focus on hover", async () => {
  await combobox.click();
  await userEvent.keyboard("g");
  await expect.element(combobox).toHaveValue("gelato");
  await page.getByRole("option", { name: "Pudding" }).hover();
  await expect.element(combobox).toHaveValue("g");
});

test("composition text", async () => {
  combobox.element().focus();
  await cdp().send("Input.imeSetComposition", {
    text: "'",
    selectionStart: 1,
    selectionEnd: 1,
  });
  await expect.element(apple).not.toBeInTheDocument();
  await cdp().send("Input.imeSetComposition", {
    text: "á",
    selectionStart: 1,
    selectionEnd: 1,
  });
  await cdp().send("Input.insertText", { text: "á" });
  await expect.element(combobox).toHaveValue("ápple");
  await expect.element(combobox).toHaveSelection("pple");
  await expectActiveDescendant(apple);
});
