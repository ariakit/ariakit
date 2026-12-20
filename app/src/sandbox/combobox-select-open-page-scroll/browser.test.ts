import { expect, test } from "vitest";
import { page, userEvent } from "vitest/browser";
import { recordScrollEvents } from "#app/test-utils/browser/scroll.ts";

// https://github.com/ariakit/ariakit/pull/6985
// https://github.com/ariakit/ariakit/issues/6986
test("keeps the page in place while the popup is being positioned", async () => {
  const select = page.getByRole("combobox", { name: "Branch" });
  // Counts hidden elements so the assertion below proves the composite element
  // doesn't exist yet, rather than only that it isn't exposed.
  const search = page.getByRole("combobox", {
    name: "Search branches",
    includeHidden: true,
  });
  const selected = page.getByRole("option", { name: "fabric-focus-blur" });

  await expect.element(select).toBeVisible();
  // The composite element is the combobox inside the popup, and the popup is
  // unmounted while closed, so it doesn't exist yet. Both halves matter: if it
  // were rendered next to the select instead, the redirect would still run, but
  // it would target an element outside the popup and go through the silent
  // path, so it couldn't move the page.
  await expect.element(search).toHaveLength(0);

  select.element().scrollIntoView({ block: "nearest", inline: "nearest" });
  const scrollY = window.scrollY;
  expect(scrollY).toBeGreaterThan(0);

  const scroll = await recordScrollEvents();

  await select.click();

  // Virtual focus: DOM focus lands on the combobox element inside the popup
  // while the selected item stays the active item.
  await expect.element(search).toHaveFocus();
  await expect.element(selected).toHaveAttribute("data-active-item");
  // Only the document scroll is preserved. The popup's own scroller still moves
  // to present the selected item.
  await expect.element(selected).toBeInViewport();

  // Read the scroll position once instead of retrying. The fix restores the
  // document scroll synchronously, before paint, so the page never moves for
  // the user. A retrying assertion would also accept a correction that lands
  // later, which is visible as a jump.
  expect(window.scrollY).toBe(scrollY);
  // The offset check alone passes for an implementation that scrolls the page
  // and scrolls it back within the same task. That still fires a document
  // scroll event, which the user sees as an overlay scrollbar flash, so the
  // movement has to be prevented rather than undone.
  expect(await scroll.events()).not.toContain("document");
});

// https://github.com/ariakit/ariakit/issues/6986
test("keeps the page in place when the composite element changes while opening", async () => {
  const select = page.getByRole("combobox", { name: "Recommended" });
  const search = page.getByRole("combobox", {
    name: "Search recommended branches",
  });
  const recommended = page.getByRole("option", { name: "fabric-focus-blur" });

  select.element().scrollIntoView({ block: "nearest", inline: "nearest" });
  const scrollY = window.scrollY;
  expect(scrollY).toBeGreaterThan(0);

  const scroll = await recordScrollEvents();

  await select.click();

  // The option focuses itself while the popup is still unpositioned, and
  // virtual focus hands that focus to the combobox inside the popup.
  await expect.element(search).toHaveFocus();
  await expect.element(recommended).toHaveAttribute("data-active-item");
  await expect.element(recommended).toBeInViewport();

  expect(window.scrollY).toBe(scrollY);
  expect(await scroll.events()).not.toContain("document");
});

// https://github.com/ariakit/ariakit/issues/6623
// https://github.com/ariakit/ariakit/issues/6986
test("keeps the page in place when the composite element registers late", async () => {
  const open = page.getByRole("button", { name: "Deferred" });
  const search = page.getByRole("combobox", {
    name: "Search deferred branches",
  });
  const recommended = page.getByRole("option", { name: "fabric-focus-blur" });

  open.element().scrollIntoView({ block: "nearest", inline: "nearest" });
  const scrollY = window.scrollY;
  expect(scrollY).toBeGreaterThan(0);

  const scroll = await recordScrollEvents();

  await open.click();

  // The option focuses itself in the same commit that mounts the search field,
  // so there is no composite element to hand focus to yet. The handoff waits
  // for one, and lands while the popup is still unpositioned.
  await expect.element(search).toHaveFocus();
  await expect.element(recommended).toHaveAttribute("data-active-item");
  await expect.element(recommended).toBeInViewport();

  expect(window.scrollY).toBe(scrollY);
  expect(await scroll.events()).not.toContain("document");
});

// https://github.com/ariakit/ariakit/issues/6986
test("keeps the page in place when the popup stays mounted while closed", async () => {
  const select = page.getByRole("combobox", { name: "Persistent" });
  const search = page.getByRole("combobox", {
    name: "Search persistent branches",
  });
  const selected = page.getByRole("option", { name: "fabric-focus-blur" });

  // Focus enters while the popup is closed. A popup that is only hidden while
  // closed never finishes positioning, so nothing that waits on positioning may
  // be left waiting from here.
  select.element().focus();
  await expect.element(select).toHaveFocus();

  select.element().scrollIntoView({ block: "nearest", inline: "nearest" });
  const scrollY = window.scrollY;
  expect(scrollY).toBeGreaterThan(0);

  const scroll = await recordScrollEvents();

  await userEvent.keyboard("{ArrowDown}");

  await expect.element(search).toHaveFocus();
  await expect.element(selected).toHaveAttribute("data-active-item");
  await expect.element(selected).toBeInViewport();

  expect(window.scrollY).toBe(scrollY);
  expect(await scroll.events()).not.toContain("document");
});
