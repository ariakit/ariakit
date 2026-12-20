import { expect } from "vitest";
import { page } from "vitest/browser";

export function getMenuWrapper() {
  const menu = page.getByRole("menu", { name: "Options" });
  const wrapper = menu.element().parentElement;
  if (!wrapper) throw new Error("Missing menu wrapper.");
  return wrapper;
}

export async function expectScroll(wrapper: HTMLElement, index: number) {
  await expect
    .poll(() => wrapper.scrollLeft, { timeout: 3000 })
    .toBe(index * wrapper.clientWidth);
}

export async function waitForScrollHandler() {
  // The submenu hides on scroll, debounced by 100 ms. Its parent’s last scroll
  // must finish before we open the next submenu.
  await new Promise((resolve) => setTimeout(resolve, 100));
}
