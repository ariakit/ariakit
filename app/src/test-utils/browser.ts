import { expect, onTestFinished } from "vitest";
import { userEvent } from "vitest/browser";
import type { Locator } from "vitest/browser";

export function undo() {
  return userEvent.keyboard("{ControlOrMeta>}z{/ControlOrMeta}");
}

export function redo() {
  return userEvent.keyboard(
    "{ControlOrMeta>}{Shift>}z{/Shift}{/ControlOrMeta}",
  );
}

/** Mount just these example boxes in an Ariakit UI sandbox. */
export function examples(...titles: string[]) {
  return { meta: { examples: titles } };
}

export function addStyle(css: string) {
  const style = document.createElement("style");
  style.textContent = css;
  document.head.append(style);
  onTestFinished(() => style.remove());
}

export async function flushFrames(frames = 2) {
  for (let i = 0; i < frames; i++) {
    await new Promise(requestAnimationFrame);
  }
}

/**
 * The active descendant has virtual focus while DOM focus stays on its owner.
 */
export async function expectActiveDescendant(item: Locator) {
  await expect
    .poll(
      () => {
        const id = document.activeElement?.getAttribute(
          "aria-activedescendant",
        );
        return !!id && document.getElementById(id) === item.element();
      },
      { message: `Expected ${item.asLocator()} to be the active descendant` },
    )
    .toBe(true);
}

/**
 * Scrolls an element into view before the pointer moves over it. Ariakit resets
 * its hover intent on scroll, and the browser sends the scroll event on a later
 * frame, so a pointer that moves right after the scroll could lose the hover.
 */
export async function scrollBeforeHover(element: Element) {
  element.scrollIntoView({ block: "nearest", inline: "nearest" });
  // No state tracks the scroll event. It comes with the next frame, before its
  // callbacks.
  await flushFrames();
}

export async function setChecked(locator: Locator, checked: boolean) {
  const element = locator.element();
  if (element.matches(':checked, [aria-checked="true"]') !== checked) {
    await locator.click();
  }
  if (checked) {
    await expect.element(locator).toBeChecked();
  } else {
    await expect.element(locator).not.toBeChecked();
  }
}
