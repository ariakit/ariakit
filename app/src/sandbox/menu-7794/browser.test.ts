import { expect, test } from "vitest";
import { page, userEvent } from "vitest/browser";
import { flushFrames } from "#app/test-utils/browser.ts";

// Inside a shadow root, the document reports the shadow host as its focused
// element, and only the shadow root knows which item has focus. An item that
// arrives at the top of the menu must not take focus from that item.
// https://github.com/ariakit/ariakit/issues/7794
test("keeps focus in place when an item arrives at the top of an open menu in a shadow root", async () => {
  const item = page.getByRole("menuitem", { name: "Paste" });

  (await page.getByRole("button", { name: "Edit" }).findElement()).focus();
  await userEvent.keyboard("{Enter}");
  await expect
    .poll(() =>
      page.getByRole("menuitem", { name: "Cut" }).element().matches(":focus"),
    )
    .toBe(true);

  await userEvent.keyboard("{ArrowDown}");
  await userEvent.keyboard("{ArrowDown}");
  await expect.poll(() => item.element().matches(":focus")).toBe(true);

  await userEvent.keyboard("{Enter}");
  await expect
    .element(page.getByRole("menuitem", { name: "Undo" }))
    .toBeVisible();
  // Focus that stays put has no positive state. The menu would take its initial
  // focus again asynchronously, after the commit the new item reports, so wait
  // through it.
  await flushFrames();
  await expect.poll(() => item.element().matches(":focus")).toBe(true);
  await expect.element(item).toHaveAttribute("data-active-item");
});

// With virtual focus, DOM focus stays on the menu element, and the item the
// user is on is the active item. The shadow root reports the menu element as
// focused, so an item that arrives must not take the place of the active one.
// https://github.com/ariakit/ariakit/issues/7794
test("keeps the active item in place when an item arrives at the top of an open menu with virtual focus in a shadow root", async () => {
  const undoItem = page.getByRole("menuitem", { name: "Undo" });

  const menu = page.getByRole("menu", { name: "Edit with virtual focus" });
  const item = page.getByRole("menuitem", { name: "Paste" });

  (
    await page
      .getByRole("button", { name: "Edit with virtual focus" })
      .findElement()
  ).focus();
  await userEvent.keyboard("{Enter}");
  await expect
    .element(page.getByRole("menuitem", { name: "Cut" }))
    .toHaveAttribute("data-active-item");

  await userEvent.keyboard("{ArrowDown}");
  await userEvent.keyboard("{ArrowDown}");
  await expect.element(item).toHaveAttribute("data-active-item");

  await userEvent.keyboard("{Enter}");
  await expect.element(undoItem).toBeVisible();
  // An active item that stays put has no positive state. The menu would take
  // its initial focus again asynchronously, after the commit the new item
  // reports, so wait through it.
  await flushFrames();
  await expect.poll(() => menu.element().matches(":focus")).toBe(true);
  await expect.element(item).toHaveAttribute("data-active-item");
  await expect.element(undoItem).not.toHaveAttribute("data-active-item");
});

// A submenu in a portal renders outside the shadow root, so the shadow root has
// no focused element while the user is in the submenu. The parent menu must
// still see that focus, which the document reports.
// https://github.com/ariakit/ariakit/issues/7794
test("keeps focus in a portal submenu when an item arrives at the top of its parent menu in a shadow root", async () => {
  const item = page.getByRole("menuitem", { name: "Paste as text" });

  (
    await page
      .getByRole("button", { name: "Edit with portal submenu" })
      .findElement()
  ).focus();
  await userEvent.keyboard("{Enter}");
  await expect
    .poll(() =>
      page.getByRole("menuitem", { name: "Cut" }).element().matches(":focus"),
    )
    .toBe(true);

  await userEvent.keyboard("{End}");
  await expect
    .poll(() =>
      page
        .getByRole("menuitem", { name: "Paste special" })
        .element()
        .matches(":focus"),
    )
    .toBe(true);
  await userEvent.keyboard("{ArrowRight}");
  await expect.poll(() => item.element().matches(":focus")).toBe(true);

  await userEvent.keyboard("{Enter}");
  await expect
    .element(page.getByRole("menuitem", { name: "Undo" }))
    .toBeVisible();
  // Focus that stays put has no positive state. The parent menu would take its
  // initial focus again asynchronously, after the commit the new item reports,
  // so wait through it.
  await flushFrames();
  await expect.poll(() => item.element().matches(":focus")).toBe(true);
  await expect.element(item).toHaveAttribute("data-active-item");
});
