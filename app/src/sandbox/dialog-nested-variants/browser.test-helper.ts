import { expect } from "vitest";
import { commands, page, userEvent } from "vitest/browser";
import { flushFrames } from "#app/test-utils/browser.ts";

export const variants = [
  "",
  " parent backdrop",
  " unmount",
  " no portal",
  " no portal portal",
];

export async function openDialog(button: string, name = button) {
  await page.getByRole("button", { name: button }).click();
  const dialog = page.getByRole("dialog", { name });
  await expect.element(dialog).toBeVisible();
  // Retain the actual element. It can lose its dialog role when another dialog
  // opens inside it, or unmount altogether when it closes.
  return dialog.element();
}

export async function expectActive(dialog: HTMLElement | SVGElement) {
  await expect.element(dialog).toBeVisible();
  await expect.element(dialog).toHaveRole("dialog");
  await expect.poll(() => dialog.closest("[inert]")).toBeNull();
}

export async function expectInactive(dialog: HTMLElement | SVGElement) {
  await expect.element(dialog).toBeVisible();
  // An ancestor of the active dialog loses its role. A dialog outside the
  // active subtree becomes inert.
  await expect
    .poll(
      () =>
        dialog.getAttribute("role") === "none" ||
        dialog.closest("[inert]") !== null,
    )
    .toBe(true);
}

export async function expectScrollLocked() {
  // The scrolling thread receives the lock when the browser paints it.
  await flushFrames();
  await userEvent.pointer({ coords: { x: 1, y: 1 } });
  const position = window.scrollY;
  await commands.wheel(0, 100);
  // A blocked wheel produces no scroll event. Wait past the browser's
  // asynchronous wheel dispatch before checking that the page stayed put.
  await new Promise((resolve) => setTimeout(resolve, 100));
  expect(window.scrollY).toBe(position);
}

export async function expectScrollRestored() {
  await userEvent.pointer({ coords: { x: 1, y: 1 } });
  const position = window.scrollY;
  await commands.wheel(0, 100);
  await expect.poll(() => window.scrollY).toBeGreaterThan(position);
}
