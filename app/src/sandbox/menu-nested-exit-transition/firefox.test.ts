import { expect, test } from "vitest";
import { page, userEvent } from "vitest/browser";

// Without the fix, only Firefox shows the submenu in this fixture. Chrome sends
// a mouseleave to the submenu button when the closing menu becomes inert under
// the pointer, which cancels the pending show.
test("doesn't open a submenu when the pointer moves onto it as the menu closes", async () => {
  await page.getByRole("button", { name: "Edit" }).click();
  await expect
    .element(page.getByRole("menu", { name: "Edit" }))
    .toHaveAttribute("data-enter");
  const undo = page
    .getByRole("menuitem", { name: "Undo" })
    .element()
    .getBoundingClientRect();
  const find = page
    .getByRole("menuitem", { name: "Find" })
    .element()
    .getBoundingClientRect();
  await userEvent.pointer({
    coords: { x: undo.x + 8, y: undo.y + undo.height / 2 },
  });
  // A hand keeps moving after the click that closes the menu. The move must
  // come before the menu becomes inert with its leave state, after the first
  // paint of the close, so the mouse moves right after the release, without the
  // checks of a locator click.
  await userEvent.pointer("[MouseLeft>]");
  await userEvent.pointer("[/MouseLeft]");
  await userEvent.pointer({
    coords: { x: find.x + 8, y: find.y + find.height / 2 },
  });
  // A submenu shows 150ms after the pointer moves onto its button. No state
  // tracks the pending show, so wait past that timeout before checking that the
  // submenu stays closed.
  await new Promise((resolve) => setTimeout(resolve, 200));
  await expect
    .element(page.getByRole("menu", { name: "Find" }))
    .not.toBeInTheDocument();
});
test("doesn't open a submenu whose show was pending when the menu closed", async () => {
  const findItem = page.getByRole("menuitem", { name: "Find" });

  await page.getByRole("button", { name: "Edit" }).click();
  await expect
    .element(page.getByRole("menu", { name: "Edit" }))
    .toHaveAttribute("data-enter");
  const find = findItem.element().getBoundingClientRect();
  // Hovering the Find button starts the 150ms show timeout of its submenu.
  // Escape closes the menu before that timeout ends, and the mouse moves again
  // on the button, since a key press stops the mouse from counting as moving,
  // and the show waits for a moving mouse. The move must come before the menu
  // becomes inert with its leave state, after the first paint of the close, so
  // the key press and the move run in the same task. They also run in the task
  // of the hover, after the menu handles it, because a slow runner can take
  // more than 150ms between two Playwright calls.
  const menu = page.getByRole("menu", { name: "Edit" }).element();
  const item = findItem.element();
  const closeOnHover = async () => {
    // The submenu must still be closed, so its show is still pending.
    const expanded = item.getAttribute("aria-expanded");
    // React commits the close in a microtask after the key press. The observer
    // runs after that commit and its layout effects.
    const closed = new Promise<void>((resolve) => {
      const observer = new MutationObserver(() => {
        observer.disconnect();
        resolve();
      });
      observer.observe(menu, { attributeFilter: ["data-open"] });
    });
    const init = { bubbles: true, composed: true };
    menu.dispatchEvent(
      new KeyboardEvent("keydown", { ...init, key: "Escape" }),
    );
    await closed;
    const { left, top, height } = item.getBoundingClientRect();
    const point = { clientX: left + 16, clientY: top + height / 2 };
    const move = { ...init, ...point, movementX: 8 };
    item.dispatchEvent(new PointerEvent("pointermove", move));
    item.dispatchEvent(new MouseEvent("mousemove", move));
    return expanded;
  };
  const expandedAtClose = new Promise<string | null>((resolve) => {
    // The document gets the mouse move after the menu handles it.
    const onMouseMove = (event: MouseEvent) => {
      if (!(event.target instanceof Node)) return;
      if (!item.contains(event.target)) return;
      document.removeEventListener("mousemove", onMouseMove);
      resolve(closeOnHover());
    };
    document.addEventListener("mousemove", onMouseMove);
  });

  await userEvent.pointer({
    coords: { x: find.x + 8, y: find.y + find.height / 2 },
  });
  expect(await expandedAtClose).toBe("false");
  // No state tracks the pending show, so wait past the 150ms timeout before
  // checking that the submenu stays closed.
  await new Promise((resolve) => setTimeout(resolve, 200));
  await expect
    .element(page.getByRole("menu", { name: "Find" }))
    .not.toBeInTheDocument();
});
