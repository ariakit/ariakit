import type { CDPSession, Page } from "@playwright/test";
import { withFramework } from "#app/test-utils/preview.ts";

interface ImeTraceEvent {
  data?: string;
  role?: string | null;
  type: string;
}

declare global {
  interface Window {
    __comboboxImeEvents?: ImeTraceEvent[];
  }
}

async function traceImeEvents(page: Page) {
  await page.evaluate(() => {
    const events: ImeTraceEvent[] = [];
    window.__comboboxImeEvents = events;
    for (const type of ["compositionstart", "compositionend", "focusin"]) {
      document.addEventListener(
        type,
        (event) => {
          const target = event.target as HTMLElement | null;
          const data =
            event instanceof CompositionEvent ? event.data : undefined;
          events.push({
            type,
            data,
            role: target?.getAttribute("role"),
          });
        },
        true,
      );
    }
  });
}

async function setComposition(cdp: CDPSession, text: string) {
  await cdp.send("Input.imeSetComposition", {
    text,
    selectionStart: text.length,
    selectionEnd: text.length,
  });
}

// While an IME handles a keystroke, Chrome reports its keydown as the "Process"
// key with keyCode 229.
async function pressProcessKey(cdp: CDPSession, code: string) {
  await cdp.send("Input.dispatchKeyEvent", {
    type: "rawKeyDown",
    key: "Process",
    code,
    windowsVirtualKeyCode: 229,
    nativeVirtualKeyCode: 229,
  });
}

withFramework(import.meta.dirname, async ({ test }) => {
  // Reproduces https://github.com/ariakit/ariakit/issues/6663
  test("keeps DOM focus in the combobox between Korean IME syllables", async ({
    page,
    q,
  }) => {
    const combobox = q.combobox("Fruit");
    const cdp = await page.context().newCDPSession(page);

    await combobox.focus();
    await traceImeEvents(page);

    // This CDP sequence is derived from a real macOS Korean 2-set trace for
    // typing t k r h k, which should produce 사과. CDP preserves the final value,
    // but it still exposes the harmful focus move that makes the native macOS
    // IME drop the composed 고 syllable and produce 사ㅏ.
    await setComposition(cdp, "ㅅ");
    await setComposition(cdp, "사");
    await setComposition(cdp, "삭");
    await setComposition(cdp, "사");
    const insertText = cdp.send("Input.insertText", { text: "사" });
    const nextSyllable = setComposition(cdp, "고");
    await Promise.all([insertText, nextSyllable]);

    const focusMove = await page.evaluate(() => {
      const events = window.__comboboxImeEvents ?? [];
      const end = events.findIndex(
        (event) => event.type === "compositionend" && event.data === "사",
      );
      const start = events.findIndex(
        (event, index) => index > end && event.type === "compositionstart",
      );
      const movedToOption =
        end >= 0 &&
        start > end &&
        events
          .slice(end + 1, start)
          .some((event) => event.type === "focusin" && event.role === "option");
      return { end, events, movedToOption, start };
    });
    test.expect(focusMove.end).toBeGreaterThanOrEqual(0);
    test.expect(focusMove.start).toBeGreaterThan(focusMove.end);
    test.expect(focusMove.movedToOption).toBe(false);

    await setComposition(cdp, "과");
    await cdp.send("Input.insertText", { text: "과" });

    await test.expect(combobox).toHaveValue("사과");
    await test.expect(q.text("Current keyword: 사과")).toBeVisible();
  });

  // Reproduces https://github.com/ariakit/ariakit/issues/8741
  test("keeps DOM focus in the combobox when the app highlights an item during IME composition", async ({
    page,
    q,
  }) => {
    const combobox = q.combobox("Highlighted fruit");
    const cdp = await page.context().newCDPSession(page);

    await combobox.click();

    // Typing t k r h k with the macOS Korean 2-set IME, which should produce
    // 사과. The app highlights 사과 as soon as ㅅ is composed.
    await setComposition(cdp, "ㅅ");
    await test.expect(q.option("사과")).toHaveAttribute("data-active-item");
    await setComposition(cdp, "사");
    await setComposition(cdp, "삭");
    await setComposition(cdp, "사");
    await cdp.send("Input.insertText", { text: "사" });
    await setComposition(cdp, "고");
    await setComposition(cdp, "과");
    await cdp.send("Input.insertText", { text: "과" });

    await test.expect(combobox).toHaveValue("사과");
    await test.expect(combobox).toBeFocused();

    // The keydown of the keystroke that starts the next composition reports the
    // Process key, but it isn't composing yet. Only the traced events show the
    // focus visit that the option would get.
    await traceImeEvents(page);
    await pressProcessKey(cdp, "KeyT");
    const movedToOption = await page.evaluate(() =>
      (window.__comboboxImeEvents ?? []).some(
        (event) => event.type === "focusin" && event.role === "option",
      ),
    );
    test.expect(movedToOption).toBe(false);
  });

  // Reproduces https://github.com/ariakit/ariakit/issues/8741
  test("keeps DOM focus in the combobox on composing keyboard events", async ({
    page,
    q,
  }) => {
    const combobox = q.combobox("Highlighted fruit");
    const cdp = await page.context().newCDPSession(page);

    await combobox.click();
    await page.keyboard.press("ArrowDown");
    await test.expect(q.option("사과")).toHaveAttribute("data-active-item");

    // Typing t n q k with the macOS Korean 2-set IME, which should produce 수바,
    // with a Backspace on the last syllable before it's committed.
    await pressProcessKey(cdp, "KeyT");
    await setComposition(cdp, "ㅅ");
    await test.expect(q.option("사과")).toHaveAttribute("data-active-item");
    await pressProcessKey(cdp, "KeyN");
    await setComposition(cdp, "수");
    await pressProcessKey(cdp, "KeyQ");
    await setComposition(cdp, "숩");
    await pressProcessKey(cdp, "KeyK");
    await setComposition(cdp, "수");
    await cdp.send("Input.insertText", { text: "수" });
    await setComposition(cdp, "바");
    // Backspace on the composing 바 syllable leaves ㅂ, and Chrome reports its
    // keyup as a composing Backspace event.
    await pressProcessKey(cdp, "Backspace");
    await setComposition(cdp, "ㅂ");
    await cdp.send("Input.dispatchKeyEvent", {
      type: "keyUp",
      key: "Backspace",
      code: "Backspace",
      windowsVirtualKeyCode: 8,
      nativeVirtualKeyCode: 8,
    });
    await setComposition(cdp, "바");
    await cdp.send("Input.insertText", { text: "바" });

    await test.expect(combobox).toHaveValue("수바");
    await test.expect(combobox).toBeFocused();
  });
});
