import { expect, test } from "vitest";
import { cdp, page, userEvent } from "vitest/browser";
import { flushFrames } from "#app/test-utils/browser.ts";

// Reproduces https://github.com/ariakit/ariakit/issues/6300
test("keeps focus in the field after Backspace clears the field first", async () => {
  const container = page.getByRole("group", { name: "Font family" });
  const input = page.getByRole("textbox", { name: "Font family" });

  page.getByRole("button", { name: "Before filled toolbar" }).element().focus();
  await userEvent.tab();

  await expect.element(container).toHaveFocus();
  await userEvent.keyboard("{Backspace}");
  await expect.element(input).toHaveValue("");
  await expect.element(container).toHaveFocus();

  await userEvent.keyboard("{Backspace}");
  await expect.element(input).toHaveFocus();

  await userEvent.keyboard("a");

  await expect.element(input).toHaveValue("a");
  await expect.element(input).toHaveFocus();
});

test("vertical toolbar moves with up and down arrows only", async () => {
  const toolbar = page.getByRole("toolbar", { name: "Vertical formatting" });
  const moveUp = page.getByRole("button", { name: "Move up" });
  const moveDown = page.getByRole("button", { name: "Move down" });

  await expect.element(toolbar).toHaveAttribute("aria-orientation", "vertical");

  moveUp.element().focus();
  await userEvent.keyboard("{ArrowRight}");
  await expect.element(moveUp).toHaveFocus();

  await userEvent.keyboard("{ArrowDown}");
  await expect.element(moveDown).toHaveFocus();

  await userEvent.keyboard("{ArrowLeft}");
  await expect.element(moveDown).toHaveFocus();

  await userEvent.keyboard("{ArrowUp}");
  await expect.element(moveUp).toHaveFocus();
});

// Reproduces https://github.com/ariakit/ariakit/issues/6579
test("keeps focus in the field on composing Enter", async () => {
  const input = page.getByRole("textbox", { name: "Message" });
  input.element().focus();
  await expect.element(input).toHaveFocus();

  await cdp().send("Input.imeSetComposition", {
    text: "に",
    selectionStart: 1,
    selectionEnd: 1,
  });
  await userEvent.keyboard("{Enter}");

  await expect.element(input).toHaveValue("Draftに");
  await expect.element(input).toHaveFocus();
});

async function pressSafariComposingEnter(input: Element) {
  const event = new KeyboardEvent("keydown", {
    bubbles: true,
    cancelable: true,
    key: "Enter",
  });
  Object.defineProperty(event, "keyCode", { get: () => 229 });
  input.dispatchEvent(event);
  // A move out of the field can land in the next frame after the keydown.
  await flushFrames();
}

test("keeps focus in the field on Safari composing Enter", async () => {
  const input = page.getByRole("textbox", { name: "Message" });

  input.element().focus();
  await expect.element(input).toHaveFocus();

  await pressSafariComposingEnter(input.element());

  await expect.element(input).toHaveFocus();
});
