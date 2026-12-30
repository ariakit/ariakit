import { expect, test } from "vitest";
import { page, userEvent } from "vitest/browser";
import type { Locator } from "vitest/browser";
import { flushFrames } from "#app/test-utils/browser.ts";

// Strict Mode is off in the tests that mount a dialog and count frames from the
// click. It makes the portal of a new dialog replace its node, and React 18
// renders that in a later task than the click. A frame between the two tasks
// delays `inert` by one frame.
const meta = { strictMode: false };

interface PaintedState {
  dialog: boolean;
  inert: boolean;
}

function isInert(element: Locator) {
  return element.element().closest("[inert]") !== null;
}

// Clicks the element and reads the page after each of the next two paints. The
// order of the paint and the `inert` change isn't observable from the rendered
// experience, so this probe reads the DOM at the start of the frame after each
// paint, before the frame callbacks of the page. A task that a frame schedules
// can run after the next frame on a busy runner, so it isn't used to read the
// page after a paint.
async function clickAndReadPaints(button: Locator, dialogName: string) {
  // Finish the initial render before measuring the two paints after the click.
  await flushFrames();
  const element = button.element();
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
  if (!(element instanceof HTMLElement))
    throw new Error("Expected an HTML button.");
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
}

test(
  "shows the modal Dialog before it disables the page",
  { meta },
  async () => {
    const states = await clickAndReadPaints(
      page.getByRole("button", { name: "Open settings" }),
      "Settings",
    );
    // The first paint shows the dialog with the page still enabled, so the page
    // doesn't restyle before the dialog shows. The next frame disables it.
    expect(states).toEqual([
      { dialog: true, inert: false },
      { dialog: true, inert: true },
    ]);
    await expect
      .element(page.getByRole("dialog", { name: "Settings" }))
      .toBeVisible();
    await expect
      .element(page.getByRole("textbox", { name: "Name" }))
      .toHaveFocus();
  },
);

test("shows the modal Dialog before it disables the page when it opens again", async () => {
  const openProfileButton = page.getByRole("button", { name: "Open profile" });
  const profileDialog = page.getByRole("dialog", { name: "Profile" });
  const completeTask1Button = page.getByRole("button", {
    name: "Complete Task 1",
  });

  await openProfileButton.click();
  await expect.element(profileDialog).toBeVisible();
  await expect.poll(() => isInert(completeTask1Button)).toBe(true);
  await page.getByRole("button", { name: "Close" }).click();
  await expect.element(profileDialog).not.toBeInTheDocument();
  await expect.poll(() => isInert(completeTask1Button)).toBe(false);
  const states = await clickAndReadPaints(openProfileButton, "Profile");
  // The dialog stays mounted, so it opens again with the id that enabled the
  // page when it closed, in an earlier frame.
  expect(states).toEqual([
    { dialog: true, inert: false },
    { dialog: true, inert: true },
  ]);
});

test(
  "disables the page before a modal Dialog without a backdrop paints",
  { meta },
  async () => {
    const states = await clickAndReadPaints(
      page.getByRole("button", { name: "Open filters" }),
      "Filters",
    );
    // Without a backdrop, a click could reach the page before the paint, so the
    // dialog disables it at once.
    expect(states).toEqual([
      { dialog: true, inert: true },
      { dialog: true, inert: true },
    ]);
  },
);

test("disables the page before a Tab press that follows the key press that opens the modal Dialog", async () => {
  const openSettingsButton = page.getByRole("button", {
    name: "Open settings",
  });

  openSettingsButton.element().focus();
  // The second key press reaches the page before the next paint.
  await userEvent.keyboard("{Enter}{Shift>}{Tab}{/Shift}");
  await expect
    .element(page.getByRole("dialog", { name: "Settings" }))
    .toBeVisible();
  await expect
    .element(page.getByRole("button", { name: "Complete Task 40" }))
    .not.toHaveFocus();
  await expect
    .element(page.getByRole("button", { name: "Open filters" }))
    .not.toHaveFocus();
  await expect.element(openSettingsButton).not.toHaveFocus();
});

test("disables the page before a click that follows the key press that opens the modal Dialog", async () => {
  const task = page.getByRole("button", { name: "Complete Task 1" });
  const filters = page.getByRole("dialog", { name: "Filters" });
  const box = task.element().getBoundingClientRect();
  page.getByRole("button", { name: "Open filters" }).element().focus();
  // The dialog has no backdrop. Check the browser's click target at the
  // position of the task immediately after React commits the dialog, before the
  // first paint. Only inert can keep the click off the task.
  const x = box.left + box.width / 2;
  const y = box.top + box.height / 2;
  expect(task.element().contains(document.elementFromPoint(x, y))).toBe(true);
  const target = new Promise<Element | null>((resolve) => {
    const observer = new MutationObserver(() => {
      if (!filters.query()) return;
      observer.disconnect();
      resolve(document.elementFromPoint(x, y));
    });
    observer.observe(document.body, { childList: true, subtree: true });
  });
  await userEvent.keyboard("{Enter}");
  const hit = await target;
  if (!(hit instanceof HTMLElement)) throw new Error("Missing click target.");
  expect(task.element().contains(hit)).toBe(false);
  await expect.element(filters).toBeVisible();
  await userEvent.pointer({ coords: { x, y }, keys: "[MouseLeft]" });
  await expect
    .element(page.getByRole("status"))
    .toHaveTextContent("Completed tasks: 0");
});

test(
  "shows a modal Dialog that replaces another one before it disables the page",
  { meta },
  async () => {
    const settingsDialog = page.getByRole("dialog", { name: "Settings" });

    await page.getByRole("button", { name: "Open settings" }).click();
    await expect.element(settingsDialog).toBeVisible();
    await expect
      .poll(() =>
        isInert(page.getByRole("button", { name: "Complete Task 1" })),
      )
      .toBe(true);
    const states = await clickAndReadPaints(
      page.getByRole("button", { name: "Save" }),
      "Saved",
    );
    // The closing dialog returns focus to its disclosure, which updates the
    // style of the enabled page, so the next dialog disables the page after it
    // paints too instead of updating the style twice before it paints.
    expect(states).toEqual([
      { dialog: true, inert: false },
      { dialog: true, inert: true },
    ]);
    await expect
      .element(page.getByRole("dialog", { name: "Saved" }))
      .toBeVisible();
    await expect.element(settingsDialog).not.toBeInTheDocument();
  },
);

test("keeps the page disabled when the element of the modal Dialog changes", async () => {
  await page.getByRole("button", { name: "Open profile" }).click();
  await expect
    .element(page.getByRole("dialog", { name: "Profile" }))
    .toBeVisible();
  await expect
    .poll(() => isInert(page.getByRole("button", { name: "Complete Task 1" })))
    .toBe(true);
  const profile = page.getByRole("dialog", { name: "Profile" });
  await expect
    .element(profile)
    .toHaveAccessibleDescription("Your public information.");
  const states = await clickAndReadPaints(
    page.getByRole("button", { name: "Edit profile" }),
    "Profile",
  );
  // The dialog enables the page and disables it again in the same frame when
  // its element changes, so the page doesn't lose `inert` while the dialog
  // stays open.
  expect(states).toEqual([
    { dialog: true, inert: true },
    { dialog: true, inert: true },
  ]);
  await expect
    .element(profile)
    .toHaveAccessibleDescription("Describe yourself.");
  await expect
    .element(profile.getByRole("textbox", { name: "Bio" }))
    .toHaveFocus();
});
