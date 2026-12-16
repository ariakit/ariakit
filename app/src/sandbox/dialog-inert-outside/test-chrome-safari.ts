import type { Locator } from "@playwright/test";
import { withFramework } from "#app/test-utils/preview.ts";

interface PaintedState {
  dialog: boolean;
  inert: boolean;
}

function isInert(element: Locator) {
  return element.evaluate((element) => element.closest("[inert]") !== null);
}

// Clicks the element and reads the page after each of the next two paints. The
// order of the paint and the `inert` change isn't observable from the rendered
// experience, so this probe reads the DOM at the start of the frame after each
// paint, before the frame callbacks of the page. A task that a frame schedules
// can run after the next frame on a busy runner, so it isn't used to read the
// page after a paint.
function clickAndReadPaints(element: Locator, dialogName: string) {
  return element.evaluate(async (element, dialogName) => {
    const doc = element.ownerDocument;
    const isDialogShown = () => {
      const heading = [...doc.querySelectorAll("[role=dialog] h1")].find(
        (heading) => heading.textContent === dialogName,
      );
      return !!heading?.checkVisibility();
    };
    const isPageInert = () => {
      const task = [...doc.querySelectorAll("button")].find(
        (button) => button.textContent === "Complete Task 1",
      );
      return !!task?.closest("[inert]");
    };
    if (!(element instanceof HTMLElement)) return [];
    const states: PaintedState[] = [];
    await new Promise<void>((resolve) => {
      // Each callback runs first in its frame, so it asks for the next frame
      // before the frame callbacks of the page do.
      const readFrames = (count: number) => {
        requestAnimationFrame(() => {
          if (count > 1) {
            readFrames(count - 1);
          }
          states.push({ dialog: isDialogShown(), inert: isPageInert() });
          if (count === 1) {
            resolve();
          }
        });
      };
      // The first frame paints the click. This asks for it before the click, so
      // it comes before the frame callbacks that the click schedules.
      requestAnimationFrame(() => readFrames(2));
      element.click();
    });
    return states;
  }, dialogName);
}

withFramework(import.meta.dirname, async ({ test }) => {
  test("shows the modal Dialog before it disables the page", async ({ q }) => {
    const states = await clickAndReadPaints(
      q.button("Open settings"),
      "Settings",
    );
    // The first paint shows the dialog with the page still enabled, so the page
    // doesn't restyle before the dialog shows. The next frame disables it.
    test.expect(states).toEqual([
      { dialog: true, inert: false },
      { dialog: true, inert: true },
    ]);
    await test.expect(q.dialog("Settings")).toBeVisible();
    await test.expect(q.textbox("Name")).toBeFocused();
  });

  test("shows the modal Dialog before it disables the page when it opens again", async ({
    q,
  }) => {
    await q.button("Open profile").click();
    await test.expect(q.dialog("Profile")).toBeVisible();
    await test.expect
      .poll(() => isInert(q.button("Complete Task 1")))
      .toBe(true);
    await q.button("Close").click();
    await test.expect(q.dialog("Profile")).toBeHidden();
    await test.expect
      .poll(() => isInert(q.button("Complete Task 1")))
      .toBe(false);
    const states = await clickAndReadPaints(
      q.button("Open profile"),
      "Profile",
    );
    // The dialog stays mounted, so it opens again with the id that enabled the
    // page when it closed, in an earlier frame.
    test.expect(states).toEqual([
      { dialog: true, inert: false },
      { dialog: true, inert: true },
    ]);
  });

  test("disables the page before a modal Dialog without a backdrop paints", async ({
    q,
  }) => {
    const states = await clickAndReadPaints(
      q.button("Open filters"),
      "Filters",
    );
    // Without a backdrop, a click could reach the page before the paint, so the
    // dialog disables it at once.
    test.expect(states).toEqual([
      { dialog: true, inert: true },
      { dialog: true, inert: true },
    ]);
  });

  test("disables the page before a Tab press that follows the key press that opens the modal Dialog", async ({
    page,
    q,
  }) => {
    await q.button("Open settings").focus();
    // The second key press reaches the page before the next paint.
    await Promise.all([
      page.keyboard.press("Enter"),
      page.keyboard.press("Shift+Tab"),
    ]);
    await test.expect(q.dialog("Settings")).toBeVisible();
    await test.expect(q.button("Complete Task 40")).not.toBeFocused();
    await test.expect(q.button("Open filters")).not.toBeFocused();
    await test.expect(q.button("Open settings")).not.toBeFocused();
  });

  test("disables the page before a click that follows the key press that opens the modal Dialog", async ({
    page,
    q,
  }) => {
    const task = q.button("Complete Task 1");
    const box = await task.boundingBox();
    if (!box) throw new Error("The task button has no box");
    await q.button("Open filters").focus();
    // The click reaches the page before the next paint. The dialog has no
    // backdrop, so only `inert` keeps the pointer away from the page.
    await Promise.all([
      page.keyboard.press("Enter"),
      page.mouse.click(box.x + box.width / 2, box.y + box.height / 2),
    ]);
    await test.expect(q.status()).toHaveText("Completed tasks: 0");
  });

  test("shows a modal Dialog that replaces another one before it disables the page", async ({
    q,
  }) => {
    await q.button("Open settings").click();
    await test.expect(q.dialog("Settings")).toBeVisible();
    await test.expect
      .poll(() => isInert(q.button("Complete Task 1")))
      .toBe(true);
    const states = await clickAndReadPaints(q.button("Save"), "Saved");
    // The closing dialog returns focus to its disclosure, which updates the
    // style of the enabled page, so the next dialog disables the page after it
    // paints too instead of updating the style twice before it paints.
    test.expect(states).toEqual([
      { dialog: true, inert: false },
      { dialog: true, inert: true },
    ]);
    await test.expect(q.dialog("Saved")).toBeVisible();
    await test.expect(q.dialog("Settings")).toBeHidden();
  });

  test("keeps the page disabled when the element of the modal Dialog changes", async ({
    q,
  }) => {
    await q.button("Open profile").click();
    await test.expect(q.dialog("Profile")).toBeVisible();
    await test.expect
      .poll(() => isInert(q.button("Complete Task 1")))
      .toBe(true);
    const states = await clickAndReadPaints(
      q.button("Edit profile"),
      "Profile",
    );
    // The dialog enables the page and disables it again in the same frame when
    // its element changes, so the page doesn't lose `inert` while the dialog
    // stays open.
    test.expect(states).toEqual([
      { dialog: true, inert: true },
      { dialog: true, inert: true },
    ]);
    await test.expect(q.textbox("Bio")).toBeFocused();
  });
});
