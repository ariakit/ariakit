import { expect, test } from "vitest";
import { page } from "vitest/browser";
import { flushFrames } from "#app/test-utils/browser.ts";
import { recordScrollEvents } from "#app/test-utils/browser/scroll.ts";

// A presentation that parks while the popup is being positioned has to be
// abandoned when the popup goes away, because closing content is never
// presented into. The store notifies its listeners synchronously, so the parked
// request is woken while the item is still rendered and still visible: nothing
// else stops it from scrolling the page to a popup that never got placed.
// https://github.com/ariakit/ariakit/issues/6986
test("abandons a parked presentation when the popup closes", async () => {
  const menu = page.getByRole("menu", { name: "Actions" });
  window.scrollTo({ top: 700 });
  await expect.poll(() => window.scrollY).toBe(700);

  await page.getByRole("button", { name: "Show Actions" }).click();
  await expect.element(menu).toBeVisible();
  // The whole test rests on the popup being genuinely unplaced here, so pin it
  // rather than trusting the held callback to have taken effect.
  await expect.element(menu).toHaveAttribute("data-placing");

  await page
    .getByRole("button", { name: "Move to last Actions action" })
    .click();
  await expect
    .element(page.getByRole("menuitem", { name: "Rename" }))
    .toHaveAttribute("data-active-item");

  const scroll = await recordScrollEvents();
  await page.getByRole("button", { name: "Hide Actions" }).click();
  await expect.element(menu).not.toBeInTheDocument();

  // Hiding is itself what would wake a surviving request: it clears the placing
  // state on the way out, while the item is still rendered. There is no
  // positive state for an abandoned presentation, so wait through the
  // checkpoint where that scroll would have landed.
  await flushFrames();
  expect(window.scrollY).toBe(700);
  expect(await scroll.events()).not.toContain("document");
});

// An animated popup stays mounted for its whole exit transition, so the mounted
// state cannot see the close on its own. Positioning that finishes during that
// transition would otherwise wake a parked request and scroll the page toward a
// popup the user has already dismissed.
test("abandons a parked presentation when an animated popup starts closing", async () => {
  const menu = page.getByRole("menu", { name: "Animated actions" });
  window.scrollTo({ top: 700 });
  await expect.poll(() => window.scrollY).toBe(700);

  await page.getByRole("button", { name: "Show Animated actions" }).click();
  await expect.element(menu).toBeVisible();
  await expect.element(menu).toHaveAttribute("data-placing");

  await page
    .getByRole("button", { name: "Move to last Animated actions action" })
    .click();
  await expect
    .element(page.getByRole("menuitem", { name: "Rename" }))
    .toHaveAttribute("data-active-item");

  const scroll = await recordScrollEvents();
  await page.getByRole("button", { name: "Hide Animated actions" }).click();
  // Still mounted, because the exit transition is running. This is the state
  // the guard exists for, and if the transition ended first the pre-existing
  // mounted latch would abandon the request instead, so pin both halves.
  await expect.element(menu).toBeVisible();
  await expect.element(menu).toHaveAttribute("data-leave");

  // Completing positioning now is what wakes a surviving request, and it has a
  // placed popup to scroll to, so nothing else would stop it.
  await page
    .getByRole("button", { name: "Finish Animated actions positioning" })
    .click();
  await flushFrames();
  expect(window.scrollY).toBe(700);
  expect(await scroll.events()).not.toContain("document");
});

// A parked presentation resolves its item again when that item's node is
// replaced, so an item that leaves for good has to end the request instead of
// sending it back to waiting. Otherwise the same item returning later, long
// after the move that asked for it, would revive the request and scroll the
// page to it.
// https://github.com/ariakit/ariakit/issues/7021
test("abandons a parked presentation when its item leaves for good", async () => {
  const menu = page.getByRole("menu", { name: "Removable actions" });
  const rename = page.getByRole("menuitem", { name: "Rename" });
  window.scrollTo({ top: 700 });
  await expect.poll(() => window.scrollY).toBe(700);

  await page.getByRole("button", { name: "Show Removable actions" }).click();
  await expect.element(menu).toBeVisible();
  await expect.element(menu).toHaveAttribute("data-placing");

  await page
    .getByRole("button", { name: "Move to last Removable actions action" })
    .click();
  await expect.element(rename).toHaveAttribute("data-active-item");

  const scroll = await recordScrollEvents();
  const toggle = page.getByRole("button", {
    name: "Toggle last Removable actions action",
  });
  await toggle.click();
  await expect.element(rename).toHaveLength(0);
  // The item comes back under the same id, so a request that went back to
  // waiting instead of ending would resolve this one and scroll to it when
  // positioning completes below.
  await toggle.click();
  await expect.element(rename).toHaveAttribute("data-active-item");

  await page
    .getByRole("button", { name: "Finish Removable actions positioning" })
    .click();
  await flushFrames();
  expect(window.scrollY).toBe(700);
  expect(await scroll.events()).not.toContain("document");
});

// The active item keeps its element when its ID changes, so the user hasn't
// moved on, and the parked request still has to bring the item into view.
// https://github.com/ariakit/ariakit/issues/9056
test("finishes a parked presentation when the ID of its item changes", async () => {
  const menu = page.getByRole("menu", { name: "Renamable actions" });
  const lastItem = menu.getByRole("menuitem", { name: "Rename" });
  await page.getByRole("button", { name: "Show Renamable actions" }).click();
  await expect.element(menu).toHaveAttribute("data-placing");
  await page
    .getByRole("button", { name: "Move to last Renamable actions action" })
    .click();
  await expect.element(lastItem).toHaveAttribute("data-active-item");

  await page
    .getByRole("button", { name: "Change ID of last Renamable actions action" })
    .click();
  await expect
    .element(lastItem)
    .toHaveAttribute("id", "renamable-actions-rename");
  await expect.element(lastItem).toHaveAttribute("data-active-item");
  expect(menu.element().scrollTop).toBe(0);

  await page
    .getByRole("button", { name: "Finish Renamable actions positioning" })
    .click();
  await expect.poll(() => menu.element().scrollTop).toBeGreaterThan(0);
  const menuRect = menu.element().getBoundingClientRect();
  const itemRect = lastItem.element().getBoundingClientRect();
  expect(itemRect.bottom).toBeLessThanOrEqual(menuRect.bottom);
});

// Turning `focusOnMove` off and on presents the move again. The ID change isn't
// a move to another item, so it doesn't cancel the move. The shared menu gets
// the move from a plain store, which doesn't know the items.
// https://github.com/ariakit/ariakit/pull/9061#discussion_r5042342182
// https://github.com/ariakit/ariakit/pull/9061#discussion_r5044181056
test.each(["Renamable actions", "Shared actions"])(
  "presents a move again after the ID of its item changes in %s",
  async (name) => {
    const menu = page.getByRole("menu", { name });
    const lastItem = menu.getByRole("menuitem", { name: "Rename" });
    const changeId = page.getByRole("button", {
      name: `Change ID of last ${name} action`,
    });
    await page.getByRole("button", { name: `Show ${name}` }).click();
    await expect.element(menu).toHaveAttribute("data-placing");
    await page
      .getByRole("button", { name: `Move to last ${name} action` })
      .click();
    await expect.element(lastItem).toHaveFocus();
    const { id } = lastItem.element();

    await changeId.click();
    await expect.element(lastItem).not.toHaveAttribute("id", id);
    const focusOnMove = page.getByRole("checkbox", {
      name: `Focus ${name} on move`,
    });
    await focusOnMove.click();
    await expect.element(focusOnMove).not.toBeChecked();
    await focusOnMove.click();
    await expect.element(lastItem).toHaveFocus();
    expect(menu.element().scrollTop).toBe(0);

    await changeId.click();
    await expect.element(lastItem).toHaveAttribute("id", id);
    await page
      .getByRole("button", { name: `Finish ${name} positioning` })
      .click();
    await expect.poll(() => menu.element().scrollTop).toBeGreaterThan(0);
  },
);
