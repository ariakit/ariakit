import { withFramework } from "#app/test-utils/preview.ts";

withFramework(import.meta.dirname, async ({ test }) => {
  // Without the fix, only Firefox shows the submenu in this fixture. Chrome
  // sends a mouseleave to the submenu button when the closing menu becomes
  // inert under the pointer, which cancels the pending show.
  test("doesn't open a submenu when the pointer moves onto it as the menu closes", async ({
    page,
    q,
  }) => {
    await q.button("Edit").click();
    await test.expect(q.menu("Edit")).toHaveAttribute("data-enter");
    const undo = await q.menuitem("Undo").boundingBox();
    const find = await q.menuitem("Find").boundingBox();
    if (!undo || !find) throw new Error("The menu items have no box");
    await page.mouse.move(undo.x + 8, undo.y + undo.height / 2);
    // A hand keeps moving after the click that closes the menu. The move must
    // come before the menu becomes inert with its leave state, after the first
    // paint of the close, so the mouse moves right after the release, without
    // the checks of a locator click.
    await page.mouse.down();
    await page.mouse.up();
    await page.mouse.move(find.x + 8, find.y + find.height / 2);
    // A submenu shows 150ms after the pointer moves onto its button. No state
    // tracks the pending show, so wait past that timeout before checking that
    // the submenu stays closed.
    await page.waitForTimeout(200);
    await test.expect(q.menu("Find")).toBeHidden();
  });
  test("doesn't open a submenu whose show was pending when the menu closed", async ({
    page,
    q,
  }) => {
    await q.button("Edit").click();
    await test.expect(q.menu("Edit")).toHaveAttribute("data-enter");
    const find = await q.menuitem("Find").boundingBox();
    if (!find) throw new Error("The Find menu item has no box");
    // Hovering the Find button starts the 150ms show timeout of its submenu.
    // Escape closes the menu before that timeout ends, and the mouse moves
    // again on the button, since a key press stops the mouse from counting as
    // moving, and the show waits for a moving mouse. The move must come before
    // the menu becomes inert with its leave state, after the first paint of the
    // close, so the key press and the move run in the same task. They also run
    // in the task of the hover, after the menu handles it, because a slow
    // runner can take more than 150ms between two Playwright calls.
    const close = await q.menu("Edit").evaluateHandle((menu) => {
      const doc = menu.ownerDocument;
      const items = Array.from(menu.querySelectorAll("[role=menuitem]"));
      const item = items.find((element) => element.textContent === "Find");
      const closeOnHover = async (item: Element) => {
        // The submenu must still be closed, so its show is still pending.
        const expanded = item.getAttribute("aria-expanded");
        // React commits the close in a microtask after the key press. The
        // observer runs after that commit and its layout effects.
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
      // The promise is wrapped, so the handle doesn't wait for the hover.
      const expandedAtClose = new Promise<string | null>((resolve) => {
        if (!item) {
          resolve(null);
          return;
        }
        // The document gets the mouse move after the menu handles it.
        const onMouseMove = (event: MouseEvent) => {
          if (!(event.target instanceof Node)) return;
          if (!item.contains(event.target)) return;
          doc.removeEventListener("mousemove", onMouseMove);
          resolve(closeOnHover(item));
        };
        doc.addEventListener("mousemove", onMouseMove);
      });
      return { expandedAtClose };
    });
    await page.mouse.move(find.x + 8, find.y + find.height / 2);
    const expandedAtClose = await close.evaluate(
      ({ expandedAtClose }) => expandedAtClose,
    );
    test.expect(expandedAtClose).toBe("false");
    // No state tracks the pending show, so wait past the 150ms timeout before
    // checking that the submenu stays closed.
    await page.waitForTimeout(200);
    await test.expect(q.menu("Find")).toBeHidden();
  });
});
