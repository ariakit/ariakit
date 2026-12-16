import { click, dispatch, press, q, sleep, type } from "@ariakit/test";
import { expect, test } from "vitest";

/**
 * Records the options that receive DOM focus. With virtual focus, an option
 * that receives DOM focus moves it back to the combobox in the same task, so
 * the focus move can only be seen through its events. In a browser, this focus
 * move commits the IME composition.
 */
function recordFocusedOptions() {
  const options: string[] = [];
  const onFocusIn = (event: FocusEvent) => {
    const target = event.target as HTMLElement;
    if (target.getAttribute("role") !== "option") return;
    options.push(target.textContent ?? "");
  };
  document.addEventListener("focusin", onFocusIn, true);
  return {
    options,
    [Symbol.dispose]: () => {
      document.removeEventListener("focusin", onFocusIn, true);
    },
  };
}

// Reproduces https://github.com/ariakit/ariakit/issues/6663
test("keeps focus in the combobox between IME composition sessions", async () => {
  const combobox = q.combobox("Fruit");

  combobox.focus();
  await type("사", combobox, { isComposing: true });
  expect(combobox).toHaveFocus();

  // A Korean IME commits the previous syllable and immediately starts composing
  // the next one within a single keystroke, so no animation frames pass between
  // compositionend and the next compositionstart.
  await dispatch.compositionEnd(combobox);
  await dispatch.compositionStart(combobox);
  await sleep();

  expect(q.option("사과")).not.toHaveFocus();
  expect(combobox).toHaveFocus();

  await type("고", combobox, { isComposing: true });
  await dispatch.compositionEnd(combobox);
  await sleep();

  expect(q.option("사과")).toHaveFocus();
});

// Reproduces https://github.com/ariakit/ariakit/issues/8741
test("keeps DOM focus in the combobox when the app highlights an item during IME composition", async () => {
  const combobox = q.combobox("Highlighted fruit");

  await click(combobox);
  using focusedOptions = recordFocusedOptions();

  await dispatch.compositionStart(combobox);
  await type("ㅅ", combobox, { isComposing: true });

  // The app highlights the first item that matches the initial consonant.
  expect(q.option("사과")).toHaveFocus();
  expect(combobox).toHaveFocus();
  expect(focusedOptions.options).toEqual([]);
});

// Reproduces https://github.com/ariakit/ariakit/issues/8741
test("keeps DOM focus in the combobox on composing keyboard events", async () => {
  const combobox = q.combobox("Highlighted fruit");

  await click(combobox);
  await press.ArrowDown();
  expect(q.option("사과")).toHaveFocus();
  using focusedOptions = recordFocusedOptions();

  await dispatch.compositionStart(combobox);
  await type("ㅅ", combobox, { isComposing: true });
  expect(q.option("사과")).toHaveFocus();

  // During a composition, Chrome reports the keydown of the next keystroke as
  // the "Process" key with keyCode 229.
  await dispatch.keyDown(combobox, {
    key: "Process",
    keyCode: 229,
    isComposing: true,
  });
  await type("수", combobox, { isComposing: true });
  expect(focusedOptions.options).toEqual([]);

  // Android virtual keyboards and the keystroke that starts a composition may
  // report the IME placeholder keys without marking them as composing.
  await type("ㅅ", combobox, { isComposing: true });
  expect(q.option("사과")).toHaveFocus();
  await dispatch.keyDown(combobox, { key: "Unidentified", keyCode: 229 });
  await dispatch.keyDown(combobox, { key: "Process", keyCode: 229 });
  expect(focusedOptions.options).toEqual([]);

  // Backspace on a composing syllable reaches the combobox as a composing keyup
  // event.
  await type("ㅅ", combobox, { isComposing: true });
  expect(q.option("사과")).toHaveFocus();
  await dispatch.keyUp(combobox, { key: "Backspace", isComposing: true });

  expect(combobox).toHaveFocus();
  expect(focusedOptions.options).toEqual([]);
});
