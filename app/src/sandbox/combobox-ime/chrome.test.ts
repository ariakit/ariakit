import { expect, onTestFinished, test } from "vitest";
import { cdp, page, userEvent } from "vitest/browser";
import { expectActiveDescendant } from "#app/test-utils/browser.ts";

const apple = page.getByRole("option", { name: "사과" });

// With virtual focus, an option that receives DOM focus moves it back to the
// input in the same task. Only the events reveal that visit, which can commit a
// composition.
function traceImeEvents() {
  const events: string[] = [];
  const record = (event: Event) => {
    if (event instanceof CompositionEvent) {
      events.push(`${event.type}:${event.data}`);
    } else if (
      event.target instanceof Element &&
      event.target.getAttribute("role") === "option"
    ) {
      events.push("focusin:option");
    }
  };
  for (const type of ["compositionstart", "compositionend", "focusin"]) {
    document.addEventListener(type, record, true);
    onTestFinished(() => document.removeEventListener(type, record, true));
  }
  return events;
}

function setComposition(text: string) {
  return cdp().send("Input.imeSetComposition", {
    text,
    selectionStart: text.length,
    selectionEnd: text.length,
  });
}

// While an IME handles a keystroke, Chrome reports its keydown as the "Process"
// key with keyCode 229.
function pressProcessKey(code: string) {
  return cdp().send("Input.dispatchKeyEvent", {
    type: "rawKeyDown",
    key: "Process",
    code,
    windowsVirtualKeyCode: 229,
    nativeVirtualKeyCode: 229,
  });
}

// The browser handles the end of a syllable and the start of the next one as
// two tasks, so a frame can run between them. Commits the text and starts the
// next composition in the second frame, which leaves one full frame in between.
async function commitWithFrameBeforeNextSyllable(text: string) {
  const nextStart = new Promise<void>((resolve) => {
    const onCompositionEnd = (event: Event) => {
      requestAnimationFrame(() => {
        requestAnimationFrame(() => {
          event.target?.dispatchEvent(
            new CompositionEvent("compositionstart", { bubbles: true }),
          );
          resolve();
        });
      });
    };
    // Captured on the window to run before the combobox handles the event, so
    // the composition starts before a callback that the combobox schedules for
    // the same frame.
    const options = { capture: true, once: true };
    window.addEventListener("compositionend", onCompositionEnd, options);
    onTestFinished(() => {
      window.removeEventListener("compositionend", onCompositionEnd, options);
    });
  });
  await cdp().send("Input.insertText", { text });
  await nextStart;
}

// https://github.com/ariakit/ariakit/issues/6663
test("keeps DOM focus in the combobox between Korean IME syllables", async () => {
  const input = page.getByRole("combobox", { name: "Fruit" });
  input.element().focus();
  const events = traceImeEvents();

  // A macOS Korean 2-set IME trace for t k r h k, which produces 사과.
  await setComposition("ㅅ");
  await setComposition("사");
  await setComposition("삭");
  await setComposition("사");
  await expect.element(input).toHaveFocus();
  // One keystroke commits the syllable and starts the next composition.
  await Promise.all([
    cdp().send("Input.insertText", { text: "사" }),
    setComposition("고"),
  ]);

  const end = events.indexOf("compositionend:사");
  const start = events.findIndex(
    (event, index) => index > end && event.startsWith("compositionstart:"),
  );
  expect(end).toBeGreaterThanOrEqual(0);
  expect(start).toBeGreaterThan(end);
  expect(events.slice(end + 1, start)).not.toContain("focusin:option");
  await expect.element(input).toHaveFocus();
  await expect.element(input).not.toHaveAttribute("aria-activedescendant");

  await setComposition("과");
  await cdp().send("Input.insertText", { text: "과" });

  await expect.element(input).toHaveValue("사과");
  await expect.element(page.getByText("Current keyword: 사과")).toBeVisible();
  await expectActiveDescendant(apple);
});

// https://github.com/ariakit/ariakit/issues/6663
test.for(["Fruit", "Filtered fruit"])(
  "keeps DOM focus in the %s combobox when a frame runs between IME syllables",
  async (name) => {
    const input = page.getByRole("combobox", { name });
    input.element().focus();
    const events = traceImeEvents();

    await setComposition("ㅅ");
    await expect.element(apple).toBeVisible();
    await setComposition("사");
    await setComposition("삭");
    await commitWithFrameBeforeNextSyllable("사");

    expect(events).toContain("compositionend:사");
    expect(events).not.toContain("focusin:option");
    await expect.element(apple).toBeVisible();
    await expect.element(input).toHaveFocus();
    await expect.element(input).not.toHaveAttribute("aria-activedescendant");

    // The first item is still selected after the last syllable.
    await setComposition("과");
    await cdp().send("Input.insertText", { text: "과" });
    await expect.element(input).toHaveValue("사과");
    await expectActiveDescendant(apple);
  },
);

// https://github.com/ariakit/ariakit/issues/8741
test("keeps DOM focus in the combobox when the app highlights an item during IME composition", async () => {
  const input = page.getByRole("combobox", { name: "Highlighted fruit" });

  await input.click();
  const events = traceImeEvents();

  // The app highlights 사과 as soon as the first consonant is composed.
  await setComposition("ㅅ");
  await expect.element(apple).toHaveAttribute("data-active-item");
  await expectActiveDescendant(apple);
  await expect.element(input).toHaveFocus();
  expect(events).not.toContain("focusin:option");
  await setComposition("사");
  await setComposition("삭");
  await setComposition("사");
  await cdp().send("Input.insertText", { text: "사" });
  await setComposition("고");
  await setComposition("과");
  await cdp().send("Input.insertText", { text: "과" });

  await expect.element(input).toHaveValue("사과");
  await expect.element(input).toHaveFocus();

  // The keydown that starts a composition can precede compositionstart.
  events.length = 0;
  await pressProcessKey("KeyT");
  expect(events).not.toContain("focusin:option");
});

// https://github.com/ariakit/ariakit/issues/8741
test("keeps DOM focus in the combobox on composing keyboard events", async () => {
  const input = page.getByRole("combobox", { name: "Highlighted fruit" });
  await input.click();
  await userEvent.keyboard("{ArrowDown}");
  await expect.element(apple).toHaveAttribute("data-active-item");
  await expectActiveDescendant(apple);
  const events = traceImeEvents();

  // Typing t n q k with the macOS Korean 2-set IME should produce 수바.
  await pressProcessKey("KeyT");
  await setComposition("ㅅ");
  await expect.element(apple).toHaveAttribute("data-active-item");
  await expectActiveDescendant(apple);
  await pressProcessKey("KeyN");
  await setComposition("수");
  expect(events).not.toContain("focusin:option");
  await pressProcessKey("KeyQ");
  await setComposition("숩");
  await pressProcessKey("KeyK");
  await setComposition("수");
  await cdp().send("Input.insertText", { text: "수" });
  await setComposition("바");
  // Backspace on 바 leaves ㅂ and sends a composing keyup.
  await pressProcessKey("Backspace");
  await setComposition("ㅂ");
  await cdp().send("Input.dispatchKeyEvent", {
    type: "keyUp",
    key: "Backspace",
    code: "Backspace",
    windowsVirtualKeyCode: 8,
    nativeVirtualKeyCode: 8,
  });
  await setComposition("바");
  await cdp().send("Input.insertText", { text: "바" });

  await expect.element(input).toHaveValue("수바");
  await expect.element(input).toHaveFocus();
});

// https://github.com/ariakit/ariakit/issues/8741
test("keeps focus when a virtual keyboard omits the composition flag", async () => {
  const input = page.getByRole("combobox", { name: "Highlighted fruit" });
  await input.click();
  await userEvent.keyboard("{ArrowDown}");
  const events = traceImeEvents();
  await setComposition("ㅅ");
  await expectActiveDescendant(apple);

  // Android virtual keyboards may omit isComposing on the IME placeholders.
  for (const key of ["Unidentified", "Process"]) {
    input
      .element()
      .dispatchEvent(
        new KeyboardEvent("keydown", { key, keyCode: 229, bubbles: true }),
      );
  }
  expect(events).not.toContain("focusin:option");
  input.element().dispatchEvent(
    new KeyboardEvent("keyup", {
      key: "Backspace",
      isComposing: true,
      bubbles: true,
    }),
  );
  await expect.element(input).toHaveFocus();
  expect(events).not.toContain("focusin:option");
});
