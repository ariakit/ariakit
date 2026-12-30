import { expect, test } from "vitest";
import { page, userEvent } from "vitest/browser";

// The focused item can become disabled. Browsers differ in when a disabled
// element loses focus: it can still have it when the menu checks where the user
// is. The user cannot stay on that item, so the menu takes its initial focus
// again on the first enabled item.
// https://github.com/ariakit/ariakit/issues/7766
test("moves focus to the first enabled item when the focused item of an open menu becomes disabled", async () => {
  const cutItem = page.getByRole("menuitem", { name: "Cut" });
  const undoItem = page.getByRole("menuitem", { name: "Undo" });

  page
    .getByRole("button", { name: "Edit with disabled Undo" })
    .element()
    .focus();
  await userEvent.keyboard("{Enter}");
  await expect.element(cutItem).toHaveFocus();
  await userEvent.keyboard("{ArrowDown}");
  await userEvent.keyboard("{ArrowDown}");
  await userEvent.keyboard("{Enter}");
  await expect.element(undoItem).not.toHaveAttribute("aria-disabled", "true");
  await userEvent.keyboard("{Home}");
  await expect.element(undoItem).toHaveFocus();

  // Undo uses up the history, so it becomes disabled.
  await userEvent.keyboard("{Enter}");
  await expect.element(undoItem).toHaveAttribute("aria-disabled", "true");
  await expect.element(cutItem).toHaveFocus();
});

// The focused item of a modal menu can become disabled too. The menu takes its
// initial focus again on the first enabled item, as a menu that is not modal
// does.
// https://github.com/ariakit/ariakit/issues/7791
test("moves focus to the first enabled item when the focused item of an open modal menu becomes disabled", async () => {
  const cutItem = page.getByRole("menuitem", { name: "Cut" });
  const undoItem = page.getByRole("menuitem", { name: "Undo" });

  page
    .getByRole("button", { name: "Modal edit with disabled Undo" })
    .element()
    .focus();
  await userEvent.keyboard("{Enter}");
  await expect.element(cutItem).toHaveFocus();
  await userEvent.keyboard("{ArrowDown}");
  await userEvent.keyboard("{ArrowDown}");
  await userEvent.keyboard("{Enter}");
  await expect.element(undoItem).not.toHaveAttribute("aria-disabled", "true");
  await userEvent.keyboard("{Home}");
  await expect.element(undoItem).toHaveFocus();

  // Undo uses up the history, so it becomes disabled.
  await userEvent.keyboard("{Enter}");
  await expect.element(undoItem).toHaveAttribute("aria-disabled", "true");
  await expect.element(cutItem).toHaveFocus();
});
