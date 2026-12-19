import { expect, test } from "vitest";
import { page, userEvent } from "vitest/browser";
import { flushFrames } from "#app/test-utils/browser.ts";

// A menu takes its initial focus when it opens. An item that arrives later
// changes which item is first, but there is no initial focus left to give, so
// focus must stay on the item the user is on.
// https://github.com/ariakit/ariakit/issues/7766
test("keeps focus in place when an item arrives at the top of an open menu", async () => {
  page.getByRole("button", { name: "Edit" }).element().focus();
  await userEvent.keyboard("{Enter}");
  await expect
    .element(page.getByRole("menuitem", { name: "Cut" }))
    .toHaveFocus();

  await userEvent.keyboard("{ArrowDown}");
  await userEvent.keyboard("{ArrowDown}");
  const item = page.getByRole("menuitem", { name: "Paste" });
  await expect.element(item).toHaveFocus();

  await userEvent.keyboard("{Enter}");
  await expect
    .element(page.getByRole("menuitem", { name: "Undo" }))
    .toBeVisible();
  await expect.element(item).toHaveFocus();
  await expect.element(item).toHaveAttribute("data-active-item");
});

// The item that received the initial focus can leave the menu after the user
// moved away from it. The item that becomes first must not take focus either.
// https://github.com/ariakit/ariakit/issues/7766
test("keeps focus in place when the first item of an open menu is removed", async () => {
  const undoItem = page.getByRole("menuitem", { name: "Undo" });

  const button = page.getByRole("button", { name: "Edit" });
  button.element().focus();
  await userEvent.keyboard("{Enter}");
  await expect
    .element(page.getByRole("menuitem", { name: "Cut" }))
    .toHaveFocus();
  // Pasting creates the history that puts Undo first in the next open.
  await userEvent.keyboard("{ArrowDown}");
  await userEvent.keyboard("{ArrowDown}");
  await userEvent.keyboard("{Enter}");
  await expect.element(undoItem).toBeVisible();
  await userEvent.keyboard("{Escape}");
  await expect.element(button).toHaveFocus();
  await expect.element(page.getByRole("menu")).not.toBeInTheDocument();
  await flushFrames();

  await userEvent.keyboard("{Enter}");
  await expect.element(undoItem).toHaveFocus();
  await userEvent.keyboard("{End}");
  const item = page.getByRole("menuitem", { name: "Clear history" });
  await expect.element(item).toHaveFocus();

  await userEvent.keyboard("{Enter}");
  await expect.element(undoItem).not.toBeInTheDocument();
  await expect.element(item).toHaveFocus();
  await expect.element(item).toHaveAttribute("data-active-item");
});

// The first item that can take the initial focus also changes when an item that
// stays in the menu becomes enabled.
// https://github.com/ariakit/ariakit/issues/7766
test("keeps focus in place when the first item of an open menu becomes enabled", async () => {
  page
    .getByRole("button", { name: "Edit with disabled Undo" })
    .element()
    .focus();
  await userEvent.keyboard("{Enter}");
  await expect
    .element(page.getByRole("menuitem", { name: "Cut" }))
    .toHaveFocus();

  await userEvent.keyboard("{ArrowDown}");
  await userEvent.keyboard("{ArrowDown}");
  const item = page.getByRole("menuitem", { name: "Paste" });
  await expect.element(item).toHaveFocus();

  await userEvent.keyboard("{Enter}");
  await expect
    .element(page.getByRole("menuitem", { name: "Undo" }))
    .not.toHaveAttribute("aria-disabled", "true");
  await expect.element(item).toHaveFocus();
  await expect.element(item).toHaveAttribute("data-active-item");
});

// https://github.com/ariakit/ariakit/issues/7766
test("keeps focus in place when the first item of an open menu becomes disabled", async () => {
  const undoItem = page.getByRole("menuitem", { name: "Undo" });

  const button = page.getByRole("button", { name: "Edit with disabled Undo" });
  button.element().focus();
  await userEvent.keyboard("{Enter}");
  await expect
    .element(page.getByRole("menuitem", { name: "Cut" }))
    .toHaveFocus();
  // Pasting creates the history that puts Undo first in the next open.
  await userEvent.keyboard("{ArrowDown}");
  await userEvent.keyboard("{ArrowDown}");
  await userEvent.keyboard("{Enter}");
  await expect.element(undoItem).not.toHaveAttribute("aria-disabled", "true");
  await userEvent.keyboard("{Escape}");
  await expect.element(button).toHaveFocus();
  await expect.element(page.getByRole("menu")).not.toBeInTheDocument();
  await flushFrames();

  await userEvent.keyboard("{Enter}");
  await expect.element(undoItem).toHaveFocus();
  await userEvent.keyboard("{End}");
  const item = page.getByRole("menuitem", { name: "Clear history" });
  await expect.element(item).toHaveFocus();

  await userEvent.keyboard("{Enter}");
  await expect.element(undoItem).toHaveAttribute("aria-disabled", "true");
  await expect.element(item).toHaveFocus();
  await expect.element(item).toHaveAttribute("data-active-item");
});

for (const label of ["Edit with submenu", "Edit with portal submenu"]) {
  // The item the user is on can be in a submenu. The parent menu must not take
  // its initial focus again, whether the submenu renders inside the parent menu
  // element or in a portal.
  // https://github.com/ariakit/ariakit/issues/7766
  test(`keeps focus in the submenu when an item arrives at the top of the "${label}" menu`, async () => {
    page.getByRole("button", { name: label }).element().focus();
    await userEvent.keyboard("{Enter}");
    await expect
      .element(page.getByRole("menuitem", { name: "Cut" }))
      .toHaveFocus();

    await userEvent.keyboard("{End}");
    await expect
      .element(page.getByRole("menuitem", { name: "Paste special" }))
      .toHaveFocus();
    await userEvent.keyboard("{ArrowRight}");
    const item = page.getByRole("menuitem", { name: "Paste as text" });
    await expect.element(item).toHaveFocus();

    await userEvent.keyboard("{Enter}");
    await expect
      .element(page.getByRole("menuitem", { name: "Undo" }))
      .toBeVisible();
    await expect.element(item).toHaveFocus();
    await expect.element(item).toHaveAttribute("data-active-item");
  });
}

// With virtual focus, DOM focus stays on the menu element, and the item the
// user is on is the active item. An item that arrives must not take its place.
// https://github.com/ariakit/ariakit/issues/7766
test("keeps the active item in place when an item arrives at the top of an open menu with virtual focus", async () => {
  const undoItem = page.getByRole("menuitem", { name: "Undo" });

  page
    .getByRole("button", { name: "Edit with virtual focus" })
    .element()
    .focus();
  await userEvent.keyboard("{Enter}");
  const menu = page.getByRole("menu", { name: "Edit with virtual focus" });
  await expect
    .element(page.getByRole("menuitem", { name: "Cut" }))
    .toHaveAttribute("data-active-item");

  await userEvent.keyboard("{ArrowDown}");
  await userEvent.keyboard("{ArrowDown}");
  const item = page.getByRole("menuitem", { name: "Paste" });
  await expect.element(item).toHaveAttribute("data-active-item");

  await userEvent.keyboard("{Enter}");
  await expect.element(undoItem).toBeVisible();
  await expect.element(menu).toHaveFocus();
  await expect.element(item).toHaveAttribute("data-active-item");
  await expect.element(undoItem).not.toHaveAttribute("data-active-item");
});

// The active item can be the one that leaves. DOM focus is still on the menu
// element, but the user is not on an item any more, so the menu takes its
// initial focus again on the item that is now first. That item is the one that
// had the initial focus before Undo arrived.
// https://github.com/ariakit/ariakit/issues/7766
test("moves to the first item when the active item of a menu with virtual focus is removed", async () => {
  const cutItem = page.getByRole("menuitem", { name: "Cut" });
  const undoItem = page.getByRole("menuitem", { name: "Undo" });

  page
    .getByRole("button", { name: "Edit with virtual focus" })
    .element()
    .focus();
  await userEvent.keyboard("{Enter}");
  const menu = page.getByRole("menu", { name: "Edit with virtual focus" });
  await expect.element(cutItem).toHaveAttribute("data-active-item");
  await userEvent.keyboard("{ArrowDown}");
  await userEvent.keyboard("{ArrowDown}");
  await userEvent.keyboard("{Enter}");
  await expect.element(undoItem).toBeVisible();
  await userEvent.keyboard("{Home}");
  await expect.element(undoItem).toHaveAttribute("data-active-item");

  // Undo uses up the history, so it leaves the menu.
  await userEvent.keyboard("{Enter}");
  await expect.element(undoItem).not.toBeInTheDocument();
  await expect.element(cutItem).toHaveAttribute("data-active-item");
  await expect.element(menu).toHaveFocus();
});

// The active item can become disabled and stay in the menu. The user cannot
// stay on it, so the menu takes its initial focus again on the first enabled
// item.
// https://github.com/ariakit/ariakit/issues/7766
test("moves to the first enabled item when the active item of a menu with virtual focus becomes disabled", async () => {
  const cutItem = page.getByRole("menuitem", { name: "Cut" });
  const undoItem = page.getByRole("menuitem", { name: "Undo" });

  const label = "Edit with virtual focus and disabled Undo";
  page.getByRole("button", { name: label }).element().focus();
  await userEvent.keyboard("{Enter}");
  const menu = page.getByRole("menu", { name: label });
  await expect.element(cutItem).toHaveAttribute("data-active-item");
  await userEvent.keyboard("{ArrowDown}");
  await userEvent.keyboard("{ArrowDown}");
  await userEvent.keyboard("{Enter}");
  await expect.element(undoItem).not.toHaveAttribute("aria-disabled", "true");
  await userEvent.keyboard("{Home}");
  await expect.element(undoItem).toHaveAttribute("data-active-item");

  // Undo uses up the history, so it becomes disabled.
  await userEvent.keyboard("{Enter}");
  await expect.element(undoItem).toHaveAttribute("aria-disabled", "true");
  await expect.element(cutItem).toHaveAttribute("data-active-item");
  await expect.element(menu).toHaveFocus();
});

// The focused item can be the one that leaves. Focus leaves the menu with it,
// so the menu takes its initial focus again on the item that is now first. That
// item is the one that had the initial focus before Undo arrived.
// https://github.com/ariakit/ariakit/issues/7766
test("moves focus to the first item when the focused item of an open menu is removed", async () => {
  const cutItem = page.getByRole("menuitem", { name: "Cut" });
  const undoItem = page.getByRole("menuitem", { name: "Undo" });

  page.getByRole("button", { name: "Edit" }).element().focus();
  await userEvent.keyboard("{Enter}");
  await expect.element(cutItem).toHaveFocus();
  await userEvent.keyboard("{ArrowDown}");
  await userEvent.keyboard("{ArrowDown}");
  await userEvent.keyboard("{Enter}");
  await expect.element(undoItem).toBeVisible();
  await userEvent.keyboard("{Home}");
  await expect.element(undoItem).toHaveFocus();

  // Undo uses up the history, so it leaves the menu.
  await userEvent.keyboard("{Enter}");
  await expect.element(undoItem).not.toBeInTheDocument();
  await expect.element(cutItem).toHaveFocus();
});

// The menu button of a modal menu counts as inside the menu, and the menu opens
// with focus on it. A target that left the menu while the user was on another
// item must not stay for the next open.
// https://github.com/ariakit/ariakit/issues/7766
test("gives the initial focus to the first item when a modal menu opens again after its first item was removed", async () => {
  const undoItem = page.getByRole("menuitem", { name: "Undo" });

  const button = page.getByRole("button", { name: "Modal edit with history" });
  button.element().focus();
  await userEvent.keyboard("{Enter}");
  await expect.element(undoItem).toHaveFocus();
  await userEvent.keyboard("{End}");
  await expect
    .element(page.getByRole("menuitem", { name: "Clear history" }))
    .toHaveFocus();
  await userEvent.keyboard("{Enter}");
  await expect.element(undoItem).not.toBeInTheDocument();
  await userEvent.keyboard("{Escape}");
  await expect.element(button).toHaveFocus();
  await expect.element(page.getByRole("menu")).not.toBeInTheDocument();
  await flushFrames();

  await userEvent.keyboard("{Enter}");
  await expect
    .element(page.getByRole("menuitem", { name: "Cut" }))
    .toHaveFocus();
});

// The item that received the initial focus can stay in the menu while another
// item arrives above it. The next open must give the initial focus to the item
// that is first then, not to the one that was first before.
// https://github.com/ariakit/ariakit/issues/7791
test("gives the initial focus to the first item when a modal menu opens again after an item arrived at its top", async () => {
  const undoItem = page.getByRole("menuitem", { name: "Undo" });

  const button = page.getByRole("button", { name: "Modal edit" });
  button.element().focus();
  await userEvent.keyboard("{Enter}");
  await expect
    .element(page.getByRole("menuitem", { name: "Cut" }))
    .toHaveFocus();
  // Pasting creates the history that puts Undo first in the next open.
  await userEvent.keyboard("{ArrowDown}");
  await userEvent.keyboard("{ArrowDown}");
  await userEvent.keyboard("{Enter}");
  await expect.element(undoItem).toBeVisible();
  await userEvent.keyboard("{Escape}");
  await expect.element(button).toHaveFocus();
  await expect.element(page.getByRole("menu")).not.toBeInTheDocument();
  await flushFrames();

  await userEvent.keyboard("{Enter}");
  await expect.element(undoItem).toHaveFocus();
});

// A modal menu must also keep focus on the item the user is on when the item
// that received the initial focus leaves the menu.
// https://github.com/ariakit/ariakit/issues/7791
test("keeps focus in place when the first item of an open modal menu is removed", async () => {
  const undoItem = page.getByRole("menuitem", { name: "Undo" });

  page
    .getByRole("button", { name: "Modal edit with history" })
    .element()
    .focus();
  await userEvent.keyboard("{Enter}");
  await expect.element(undoItem).toHaveFocus();
  await userEvent.keyboard("{End}");
  const item = page.getByRole("menuitem", { name: "Clear history" });
  await expect.element(item).toHaveFocus();

  await userEvent.keyboard("{Enter}");
  await expect.element(undoItem).not.toBeInTheDocument();
  await expect.element(item).toHaveFocus();
  await expect.element(item).toHaveAttribute("data-active-item");
});

// The mouse gives the initial focus to the menu element. The item that received
// the initial focus of an earlier keyboard open must not take its place.
// https://github.com/ariakit/ariakit/issues/7791
test("gives the initial focus to the menu element when a modal menu opens with the mouse after a keyboard open", async () => {
  const button = page.getByRole("button", { name: "Modal edit" });
  button.element().focus();
  await userEvent.keyboard("{Enter}");
  await expect
    .element(page.getByRole("menuitem", { name: "Cut" }))
    .toHaveFocus();
  await userEvent.keyboard("{Escape}");
  await expect.element(button).toHaveFocus();

  await button.click();
  await expect
    .element(page.getByRole("menu", { name: "Modal edit" }))
    .toHaveFocus();
});

// A trigger that shows the menu through the store does not turn auto focus on,
// so a modal menu gives its initial focus to the menu element. The menu gets no
// new target then, and the target of an earlier open must not stay for it.
// https://github.com/ariakit/ariakit/issues/7791
test("gives the initial focus to the menu element when a modal menu opens without auto focus after a keyboard open", async () => {
  const button = page.getByRole("button", { name: "Row actions" });
  button.element().focus();
  await userEvent.keyboard("{Enter}");
  await expect
    .element(page.getByRole("menuitem", { name: "Rename" }))
    .toHaveFocus();
  await userEvent.keyboard("{Escape}");
  await expect.element(button).toHaveFocus();

  await page.getByRole("button", { name: "Open row actions" }).click();
  await expect
    .element(page.getByRole("menu", { name: "Row actions" }))
    .toHaveFocus();
});

// The focused item of a modal menu can be the one that leaves. Focus leaves the
// menu with it, so the menu takes its initial focus again on the item that is
// now first, as a menu that is not modal does.
// https://github.com/ariakit/ariakit/issues/7791
test("moves focus to the first item when the focused item of an open modal menu is removed", async () => {
  const cutItem = page.getByRole("menuitem", { name: "Cut" });
  const undoItem = page.getByRole("menuitem", { name: "Undo" });

  page.getByRole("button", { name: "Modal edit" }).element().focus();
  await userEvent.keyboard("{Enter}");
  await expect.element(cutItem).toHaveFocus();
  await userEvent.keyboard("{ArrowDown}");
  await userEvent.keyboard("{ArrowDown}");
  await userEvent.keyboard("{Enter}");
  await expect.element(undoItem).toBeVisible();
  await userEvent.keyboard("{Home}");
  await expect.element(undoItem).toHaveFocus();

  // Undo uses up the history, so it leaves the menu.
  await userEvent.keyboard("{Enter}");
  await expect.element(undoItem).not.toBeInTheDocument();
  await expect.element(cutItem).toHaveFocus();
});

for (const label of ["Modal bookmarks", "Inline modal bookmarks"]) {
  // A modal menu opens with focus on its menu button, which counts as inside
  // the menu, and the Close button takes focus while the bookmarks load. The
  // user chose neither place, so the menu still owes its initial focus to the
  // first item that arrives. This applies to a menu that stays mounted and to a
  // menu that mounts next to its button when it opens.
  // https://github.com/ariakit/ariakit/issues/7791
  test(`gives the initial focus to the first item that arrives in the "${label}" menu`, async () => {
    const item = page.getByRole("menuitem", { name: "Ariakit" });

    page.getByRole("button", { name: label }).element().focus();
    await userEvent.keyboard("{Enter}");
    await expect
      .element(page.getByRole("button", { name: "Close" }))
      .toHaveFocus();
    await expect.element(item).not.toBeInTheDocument();
    // The bookmarks arrive 1000ms after the menu opens.
    await expect.element(item, { timeout: 3000 }).toHaveFocus();
  });
}

// A menu that opens before it has an item still owes its initial focus to the
// first item that arrives. Focus is on the menu element until then, and that
// must not count as focus to keep in place.
// https://github.com/ariakit/ariakit/issues/7766
test("gives the initial focus to the first item that arrives in a menu that opened without items", async () => {
  const item = page.getByRole("menuitem", { name: "Ariakit" });

  page.getByRole("button", { name: "Bookmarks" }).element().focus();
  await userEvent.keyboard("{Enter}");
  await expect
    .element(page.getByRole("menu", { name: "Bookmarks" }))
    .toHaveFocus();
  await expect.element(item).not.toBeInTheDocument();
  // The bookmarks arrive 1000ms after the menu opens.
  await expect.element(item, { timeout: 3000 }).toHaveFocus();
});

// While a menu loads its items again, it has no item to focus, and the dialog
// gives its fallback focus to the first control in the menu. The user did not
// choose that control, so the menu still owes its initial focus to the first
// item that arrives.
// https://github.com/ariakit/ariakit/issues/7766
test("gives the initial focus to the first item that arrives after a menu reloads its items", async () => {
  const ariakitItem = page.getByRole("menuitem", { name: "Ariakit" });

  page.getByRole("button", { name: "Bookmarks" }).element().focus();
  await userEvent.keyboard("{Enter}");
  // The bookmarks arrive 1000ms after the menu opens.
  await expect.element(ariakitItem, { timeout: 3000 }).toHaveFocus();
  await userEvent.keyboard("{End}");
  await expect
    .element(page.getByRole("menuitem", { name: "Reload" }))
    .toHaveFocus();

  await userEvent.keyboard("{Enter}");
  await expect
    .element(page.getByRole("button", { name: "Close" }))
    .toHaveFocus();
  await expect.element(ariakitItem).not.toBeInTheDocument();
  // The bookmarks arrive 1000ms after the reload starts.
  await expect.element(ariakitItem, { timeout: 3000 }).toHaveFocus();
});

// The user can be on a control of the menu that is not an item. The items can
// change while that control has focus, also to no item and back, and focus must
// stay on the control.
// https://github.com/ariakit/ariakit/issues/7766
test("keeps focus on a control of the menu when the items change", async () => {
  const ariakitItem = page.getByRole("menuitem", { name: "Ariakit" });

  page.getByRole("button", { name: "Bookmarks" }).element().focus();
  await userEvent.keyboard("{Enter}");
  // The bookmarks arrive 1000ms after the menu opens.
  await expect.element(ariakitItem, { timeout: 3000 }).toHaveFocus();
  await userEvent.tab({ shift: true });
  const filter = page.getByRole("textbox", { name: "Filter bookmarks" });
  await expect.element(filter).toHaveFocus();

  // React becomes the first item, but focus must stay in the filter.
  await userEvent.keyboard("e");
  await expect.element(ariakitItem).not.toBeInTheDocument();
  await expect
    .element(page.getByRole("menuitem", { name: "React" }))
    .toBeVisible();
  await expect.element(filter).toHaveFocus();

  // No bookmark matches, and then all of them match again.
  await userEvent.keyboard("x");
  await expect
    .element(page.getByRole("menuitem", { name: "No bookmarks" }))
    .toBeVisible();
  await expect.element(filter).toHaveFocus();
  await userEvent.keyboard("{Backspace}");
  await expect
    .element(page.getByRole("menuitem", { name: "React" }))
    .toBeVisible();
  await expect.element(filter).toHaveFocus();
  await userEvent.keyboard("{Backspace}");
  await expect.element(ariakitItem).toBeVisible();
  await expect.element(filter).toHaveFocus();
});

// The menu button of a modal menu stays available while the menu is open, so
// the user can move to it and close the menu from there. Focus must stay on the
// button while the menu is open, and the next open must still give the initial
// focus to the item that is first then.
// https://github.com/ariakit/ariakit/issues/7791
test("gives the initial focus to the first item when a modal menu opens again after it closed from its menu button", async () => {
  const undoItem = page.getByRole("menuitem", { name: "Undo" });

  const button = page.getByRole("button", { name: "Modal edit" });

  button.element().focus();
  await userEvent.keyboard("{Enter}");
  await expect
    .element(page.getByRole("menuitem", { name: "Cut" }))
    .toHaveFocus();
  // Pasting creates the history that puts Undo first in the next open.
  await userEvent.keyboard("{ArrowDown}");
  await userEvent.keyboard("{ArrowDown}");
  await userEvent.keyboard("{Enter}");
  await expect.element(undoItem).toBeVisible();

  await userEvent.tab({ shift: true });
  await expect.element(button).toHaveFocus();
  // Focus that stays put has no positive state. The menu would take focus again
  // asynchronously, after the commit that follows the focus event of the
  // button, so wait through it.
  await flushFrames();
  await expect.element(button).toHaveFocus();

  await userEvent.keyboard("{Enter}");
  await expect
    .element(page.getByRole("menu", { name: "Modal edit" }))
    .not.toBeInTheDocument();
  await userEvent.keyboard("{Enter}");
  await expect.element(undoItem).toHaveFocus();
});

// A control that is not an item can disable itself in the update that changes
// the first enabled item. It still has DOM focus when the menu checks where the
// user is, but it is about to lose it, so the menu takes focus again and focus
// stays inside the menu.
// https://github.com/ariakit/ariakit/issues/7766
test("keeps focus inside the menu when a focused control of the menu disables itself", async () => {
  const clearButton = page.getByRole("button", { name: "Clear" });

  page.getByRole("button", { name: "Bookmarks" }).element().focus();
  await userEvent.keyboard("{Enter}");
  await expect
    .element(page.getByRole("menuitem", { name: "Ariakit" }))
    .toHaveFocus();
  await userEvent.tab();
  await expect.element(clearButton).toHaveFocus();

  await userEvent.keyboard("{Enter}");
  await expect.element(clearButton).toBeDisabled();
  await expect
    .element(page.getByRole("button", { name: "Close" }))
    .toHaveFocus();
});
