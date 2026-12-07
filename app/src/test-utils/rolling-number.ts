import type { Locator } from "@playwright/test";

// Helpers for tests of the Ariakit UI RollingNumber component.

export interface DigitWindow {
  /**
   * The line of the strip at the top of the window. A whole number at rest, and
   * a fraction while the strip rolls between two lines.
   */
  line: number;
  /** The number of digits in each copy of the strip. */
  base: number;
}

/**
 * Returns the digit windows of a rolling number, from the left. The strip
 * starts at line 0, and each copy of its digits has `base` lines.
 */
export function getDigitWindows(number: Locator) {
  return number.evaluate((element) => {
    const windows = element.querySelectorAll(".ui-rolling-number-digit");
    return Array.from(windows, (digit) => {
      const style = getComputedStyle(digit);
      const strip = getComputedStyle(digit, "::before");
      const lineHeight = digit.getBoundingClientRect().height;
      const translate = Number.parseFloat(strip.translate.split(" ")[1] ?? "0");
      const transform = new DOMMatrixReadOnly(strip.transform).m42;
      const base = Number(style.getPropertyValue("--rolling-number-base"));
      const line = -(translate + transform) / lineHeight;
      return { line: Math.round(line * 1000) / 1000, base };
    });
  });
}

/**
 * Returns the digits that the windows of a rolling number show at rest, as the
 * numbers of their places in the strip, such as `"1300"`.
 */
export async function getShownDigits(number: Locator) {
  const windows = await getDigitWindows(number);
  return windows
    .map(({ line, base }) => `${((Math.round(line) % base) + base) % base}`)
    .join("");
}

/**
 * Pauses every roll of a rolling number at a fraction of its duration, so a
 * test can read where the strips are in the middle of a roll. Returns the
 * number of rolls.
 */
export function pauseRolls(number: Locator, fraction: number) {
  return number.evaluate((element, fraction) => {
    const rolls = element
      .getAnimations({ subtree: true })
      .filter(
        (animation) =>
          animation instanceof CSSTransition &&
          animation.transitionProperty === "translate",
      );
    for (const roll of rolls) {
      const duration = Number(roll.effect?.getTiming().duration ?? 0);
      roll.pause();
      roll.currentTime = duration * fraction;
    }
    return rolls.length;
  }, fraction);
}

interface ClickRepeatedlyParams {
  button: Locator;
  number: Locator;
  clicks: number;
  /** The time between two clicks, in milliseconds. */
  interval: number;
}

interface WatchedLines {
  /** The lowest line at the top of a digit window. */
  min: number;
  /** The highest line at the top of a digit window. */
  max: number;
  /** How many digit windows were replaced to show a digit at once. */
  remounts: number;
}

/**
 * Clicks a button at a steady pace, timed in the page, and watches the digit
 * windows of a rolling number on every frame until the rolls end.
 */
export async function clickRepeatedly({
  button,
  number,
  clicks,
  interval,
}: ClickRepeatedlyParams): Promise<WatchedLines> {
  const root = await number.elementHandle();
  return button.evaluate(
    async (element, { root, clicks, interval }) => {
      const result = { min: Infinity, max: -Infinity, remounts: 0 };
      const windows = () => root?.querySelectorAll(".ui-rolling-number-digit");
      const observer = new MutationObserver((records) => {
        for (const record of records) {
          for (const node of record.removedNodes) {
            if (!(node instanceof Element)) continue;
            if (!node.classList.contains("ui-rolling-number-digit")) continue;
            result.remounts += 1;
          }
        }
      });
      if (root) {
        observer.observe(root, { childList: true, subtree: true });
      }
      let done = false;
      const sample = () => {
        for (const digit of windows() ?? []) {
          const strip = getComputedStyle(digit, "::before");
          const height = digit.getBoundingClientRect().height;
          const [, y = "0"] = strip.translate.split(" ");
          const transform = new DOMMatrixReadOnly(strip.transform).m42;
          const line = -(Number.parseFloat(y) + transform) / height;
          result.min = Math.min(result.min, line);
          result.max = Math.max(result.max, line);
        }
        if (done) return;
        requestAnimationFrame(sample);
      };
      requestAnimationFrame(sample);
      for (let i = 0; i < clicks; i++) {
        if (element instanceof HTMLElement) {
          element.click();
        }
        await new Promise((resolve) => setTimeout(resolve, interval));
      }
      // A roll that a later change replaces rejects its finished promise.
      await Promise.allSettled(
        (root?.getAnimations({ subtree: true }) ?? []).map(
          (animation) => animation.finished,
        ),
      );
      done = true;
      observer.disconnect();
      return result;
    },
    { root, clicks, interval },
  );
}

interface PartOffset {
  /** The text of the part. */
  text: string;
  /**
   * The horizontal distance from where the visual layer shows the part to where
   * the text layer shows its characters.
   */
  offset: number;
  /** The vertical distance between the centers of the part and its text. */
  offsetY: number;
}

/**
 * Returns the parts of a rolling number at rest that have a width, each with
 * the distance from where the visual layer shows it to where the text layer
 * shows its characters. The distances are 0 when the visual layer shows the
 * parts in the order of the text and the text lies over them.
 */
export function getPartOffsets(number: Locator) {
  return number.evaluate((element) => {
    const node = element.querySelector(".ui-rolling-number-text")?.firstChild;
    if (!(node instanceof Text)) return [];
    // The text of a part is a CSS string in its style, or the digit that the
    // window of its strip shows.
    const getText = (part: Element) => {
      const symbol = part.querySelector<HTMLElement>(
        ".ui-rolling-number-symbol",
      );
      if (symbol) {
        const value = symbol.style.getPropertyValue("--rolling-number-symbol");
        return value.slice(1, -1).replace(/\\(.)/g, "$1");
      }
      const digit = part.querySelector<HTMLElement>(".ui-rolling-number-digit");
      if (!digit) return "";
      const style = getComputedStyle(digit);
      const position = Number(
        digit.style.getPropertyValue("--rolling-number-position"),
      );
      const base = Number(style.getPropertyValue("--rolling-number-base"));
      const glyphs = style
        .getPropertyValue("--rolling-number-glyphs")
        .replace(/^\s*"|"\s*$/g, "")
        .split(/\\a ?/i)
        .filter(Boolean);
      return glyphs[((position % base) + base) % base] ?? "";
    };
    const offsets: PartOffset[] = [];
    let start = 0;
    for (const part of element.querySelectorAll(".ui-rolling-number-part")) {
      const text = getText(part);
      const range = document.createRange();
      range.setStart(node, start);
      range.setEnd(node, start + text.length);
      start += text.length;
      const textRects = Array.from(range.getClientRects()).filter(
        (rect) => rect.width > 0.5,
      );
      const rect = part.getBoundingClientRect();
      if (rect.width < 0.5) continue;
      const [textRect] = textRects;
      if (!textRect) continue;
      const textLeft = Math.min(...textRects.map(({ x }) => x));
      const centerY = rect.y + rect.height / 2;
      const textCenterY = textRect.y + textRect.height / 2;
      offsets.push({
        text,
        offset: rect.x - textLeft,
        offsetY: centerY - textCenterY,
      });
    }
    return offsets;
  });
}
