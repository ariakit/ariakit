import { expect, test } from "vitest";
import { page, userEvent } from "vitest/browser";
import { flushFrames } from "#app/test-utils/browser.ts";

// A popup takes its initial focus once each time it opens. A pass that runs
// later, while the popup is open, has no initial focus left to give, so it must
// leave focus on the item the user moved to.
// https://github.com/ariakit/ariakit/issues/7625
test("keeps focus on a moved item after an open popup repositions itself", async () => {
  page.getByRole("button", { name: "Actions" }).element().focus();
  await userEvent.keyboard("{Enter}");
  const menu = page.getByRole("menu", { name: "Actions" });
  const finish = page.getByRole("button", {
    name: "Finish Actions positioning",
  });
  const item = page.getByRole("menuitem", { name: "Action 3" });
  await expect.element(menu).toHaveAttribute("data-placing");
  // The buttons that drive a pass stand in for work the application does on its
  // own, so they are dispatched to. A click would move focus out of the menu,
  // and the popup never takes focus back from outside.
  finish.element().dispatchEvent(new MouseEvent("click", { bubbles: true }));
  await expect
    .element(page.getByRole("menuitem", { name: "Action 1" }))
    .toHaveFocus();

  await userEvent.keyboard("{ArrowDown}");
  await userEvent.keyboard("{ArrowDown}");
  await expect.element(item).toHaveFocus();

  page
    .getByRole("button", { name: "Reposition Actions" })
    .element()
    .dispatchEvent(new MouseEvent("click", { bubbles: true }));
  await expect.element(menu).toHaveAttribute("data-placing");
  finish.element().dispatchEvent(new MouseEvent("click", { bubbles: true }));
  await expect.element(menu).not.toHaveAttribute("data-placing");
  // Focus that stays put has no positive state. The popup would take its
  // initial focus from an effect and a microtask that follow the commit the
  // attribute above reports, and `dispatch` flushes only microtasks, so cross a
  // macrotask.
  await flushFrames();
  await expect.element(item).toHaveFocus();
  await expect.element(item).toHaveAttribute("data-active-item");
});

// An `autoFocusOnShow` callback can take the initial focus on its own and
// return `false`. That answer is the initial focus of the open, so a later pass
// must not ask the callback again, or it moves focus back to its item.
// https://github.com/ariakit/ariakit/pull/7762#discussion_r4204210733
test("keeps focus on a moved item when the app took the initial focus", async () => {
  page.getByRole("button", { name: "Recent actions" }).element().focus();
  await userEvent.keyboard("{Enter}");
  const menu = page.getByRole("menu", { name: "Recent actions" });
  const finish = page.getByRole("button", {
    name: "Finish Recent actions positioning",
  });
  const item = page.getByRole("menuitem", { name: "Paste" });
  await expect.element(menu).toHaveAttribute("data-placing");
  // The buttons that drive a pass stand in for work the application does on its
  // own, so they are dispatched to. A click would move focus out of the menu.
  finish.element().dispatchEvent(new MouseEvent("click", { bubbles: true }));
  await expect
    .element(page.getByRole("menuitem", { name: "Copy" }))
    .toHaveFocus();

  await userEvent.keyboard("{ArrowDown}");
  await expect.element(item).toHaveFocus();

  page
    .getByRole("button", { name: "Reposition Recent actions" })
    .element()
    .dispatchEvent(new MouseEvent("click", { bubbles: true }));
  await expect.element(menu).toHaveAttribute("data-placing");
  finish.element().dispatchEvent(new MouseEvent("click", { bubbles: true }));
  await expect.element(menu).not.toHaveAttribute("data-placing");
  // Focus that stays put has no positive state. The popup would ask the
  // callback from an effect that follows the commit the attribute above
  // reports, and `dispatch` flushes only microtasks, so cross a macrotask.
  await flushFrames();
  await expect.element(item).toHaveFocus();
  await expect.element(item).toHaveAttribute("data-active-item");
});

// The initial focus that a popup took counts for one open. A popup that opens
// again waits for its new pass, and then takes its initial focus again.
// https://github.com/ariakit/ariakit/issues/7625
test("holds the initial focus of a popup that opens again until it is placed", async () => {
  const trigger = page.getByRole("button", { name: "Actions" });
  const finish = page.getByRole("button", {
    name: "Finish Actions positioning",
  });
  await trigger.click();
  const menu = page.getByRole("menu", { name: "Actions" });
  await finish.click();
  await expect.element(menu).toHaveFocus();

  await userEvent.keyboard("{Escape}");
  await expect.element(menu).not.toBeInTheDocument();
  await expect.element(trigger).toHaveFocus();

  // The new positioning pass must finish before the menu takes focus.
  await trigger.click();
  await expect.element(menu).toHaveAttribute("data-placing");
  await expect.element(trigger).toHaveFocus();

  await finish.click();
  await expect.element(menu).not.toHaveAttribute("data-placing");
  await expect.element(menu).toHaveFocus();
});

// Moving an open popup into a portal replaces its elements. The new element
// starts at its origin and has not taken the initial focus, so the popup takes
// it again, and only once that element has been positioned.
// https://github.com/ariakit/ariakit/issues/7625
test("holds the initial focus of a popup whose element is replaced until it is placed", async () => {
  const finish = page.getByRole("button", {
    name: "Finish Portal actions positioning",
  });
  await page.getByRole("button", { name: "Portal actions" }).click();
  await finish.click();
  await expect
    .element(page.getByRole("menu", { name: "Portal actions" }))
    .toHaveFocus();

  // The move stands in for work the application does on its own, so it is
  // dispatched to. A click would put focus on the button, where it stays
  // whether or not the popup waits.
  page
    .getByRole("button", { name: "Move Portal actions to a portal" })
    .element()
    .dispatchEvent(new MouseEvent("click", { bubbles: true }));
  await expect
    .element(page.getByRole("menu", { name: "Portal actions" }))
    .toHaveAttribute("data-placing");
  // A popup that waits has no positive state. Its initial focus would come from
  // an effect and a microtask, and `dispatch` flushes only microtasks, so cross
  // a macrotask.
  await flushFrames();
  const menu = page.getByRole("menu", { name: "Portal actions" });
  await expect.element(menu).toHaveAttribute("data-placing");
  await expect.element(menu).not.toHaveFocus();

  finish.element().dispatchEvent(new MouseEvent("click", { bubbles: true }));
  await expect.element(menu).toHaveFocus();
  await expect.element(menu).not.toHaveAttribute("data-placing");
});

// A popup with a leave transition stays mounted while it leaves. When another
// button opens it again in that time, it is a new open at a new place, so the
// popup waits for the pass that moves it there.
// https://github.com/ariakit/ariakit/issues/7625
test("holds the initial focus of a popup that opens again while it is leaving until it is placed", async () => {
  const finish = page.getByRole("button", {
    name: "Finish Row actions positioning",
  });
  const secondButton = page.getByRole("button", { name: "Second row actions" });
  page.getByRole("button", { name: "First row actions" }).element().focus();
  await userEvent.keyboard("{Enter}");
  const menu = page.getByRole("menu", { name: "Row actions" });
  const item = page.getByRole("menuitem", { name: "Rename row" });
  await expect.element(menu).toHaveAttribute("data-placing");
  // The button stands in for work the application does on its own, so it is
  // dispatched to. A click outside the menu would close it.
  finish.element().dispatchEvent(new MouseEvent("click", { bubbles: true }));
  await expect.element(item).toHaveFocus();

  // Focus on the other button closes the menu, which starts to leave.
  secondButton.element().focus();
  await expect.element(menu).toHaveAttribute("data-leave");
  // The new positioning pass must finish before the menu takes focus.
  await userEvent.keyboard("{Enter}");
  await expect.element(menu).toHaveAttribute("data-placing");
  await expect.element(secondButton).toHaveFocus();

  finish.element().dispatchEvent(new MouseEvent("click", { bubbles: true }));
  await expect.element(item).toHaveFocus();
  await expect.element(menu).not.toHaveAttribute("data-placing");
});
