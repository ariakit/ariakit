import { assert, expect, test, vi } from "vitest";
import type { Locator } from "vitest/browser";
import { page, userEvent } from "vitest/browser";
import { flushFrames } from "#app/test-utils/browser.ts";
import {
  expectInScrollport,
  expectVerticallyCentered,
  recordScrollEvents,
} from "#app/test-utils/browser/scroll.ts";

async function expectAtScrollportBottom(listbox: Locator, item: Locator) {
  await expect
    .poll(() => {
      const list = listbox.element();
      const bottom =
        list.getBoundingClientRect().top + list.clientTop + list.clientHeight;
      return item.element().getBoundingClientRect().bottom - bottom;
    })
    .toBeCloseTo(0, 0);
}

function inlineEdges(scrollport: Locator) {
  const element = scrollport.element();
  const left = element.getBoundingClientRect().left + element.clientLeft;
  return { left, right: left + element.clientWidth };
}

async function expectHorizontallyVisible(scrollport: Locator, item: Locator) {
  await expect
    .poll(() => {
      const edges = inlineEdges(scrollport);
      const box = item.element().getBoundingClientRect();
      return Math.max(edges.left - box.left, box.right - edges.right);
    })
    .toBeLessThanOrEqual(0);
}

async function expectAtInlineStart(scrollport: Locator, item: Locator) {
  const side =
    getComputedStyle(scrollport.element()).direction === "rtl"
      ? "right"
      : "left";
  await expect
    .poll(
      () =>
        item.element().getBoundingClientRect()[side] -
        inlineEdges(scrollport)[side],
    )
    .toBeCloseTo(0, 0);
}

// https://github.com/ariakit/ariakit/pull/6832
test("focuses a far item reached through typeahead", async () => {
  const select = page.getByRole("combobox", { name: "Selected fruit" });
  await select.click();
  await expect.element(select).toHaveAttribute("aria-expanded", "true");

  const apple = page.getByRole("option", { name: "Apple" });
  const lychee = page.getByRole("option", { name: "Lychee" });
  // A runner stall of over 500ms between "l" and "y" splits the typeahead query
  // and leaves Lemon active. Home restarts from Apple with an empty query, so a
  // retry can't reach Lychee by cycling through the "l" items.
  // https://github.com/ariakit/ariakit/issues/7610
  await vi.waitFor(
    async () => {
      await userEvent.keyboard("{Home}");
      await expect.element(apple).toHaveAttribute("data-active-item");
      await userEvent.keyboard("ly");
      await expect
        .element(lychee, { timeout: 1000 })
        .toHaveAttribute("data-active-item");
    },
    { timeout: 5000 },
  );
  await expect.element(lychee).toBeInViewport();
  await expect.element(select).toHaveFocus();
});

test("reopening presents a far selected item", async () => {
  const select = page.getByRole("combobox", { name: "Single selected fruit" });
  await select.click();
  await expect.element(select).toHaveAttribute("aria-expanded", "true");
  await expect
    .element(page.getByRole("option", { name: "Apple" }))
    .toHaveAttribute("data-active-item");

  const watermelon = page.getByRole("option", { name: "Watermelon" });
  await userEvent.keyboard("w");
  await expect.element(watermelon).toHaveAttribute("data-active-item");
  await userEvent.keyboard("{Enter}");
  await expect.element(select).toHaveTextContent("Watermelon");
  await expect.element(page.getByRole("listbox")).not.toBeInTheDocument();
  await select.click();

  await expect.element(watermelon).toHaveAttribute("data-active-item");
  await expectVerticallyCentered(page.getByRole("listbox"), watermelon);
  await expect.element(select).toHaveFocus();
});

// https://github.com/ariakit/ariakit/issues/7011
test("centers the selected item only on open", async () => {
  const select = page.getByRole("combobox", { name: "Centered fruit" });
  const mango = page.getByRole("option", { name: "Mango" });
  const watermelon = page.getByRole("option", { name: "Watermelon" });
  select.element().scrollIntoView({ block: "nearest", inline: "nearest" });
  await expect.element(select).toBeInViewport({ ratio: 1 });
  const scrollY = window.scrollY;
  const scroll = await recordScrollEvents();

  await select.click();

  const listbox = page.getByRole("listbox");
  await expect.element(mango).toHaveAttribute("data-active-item");
  await expect.element(listbox).not.toHaveAttribute("data-placing");
  await expectVerticallyCentered(listbox, mango);
  expect(window.scrollY).toBe(scrollY);
  expect(await scroll.events()).not.toContain("document");

  for (let i = 0; i < 6; i += 1) {
    await userEvent.keyboard("{ArrowUp}");
  }
  await expect
    .element(page.getByRole("option", { name: "Jackfruit" }))
    .toHaveAttribute("data-active-item");
  for (let i = 0; i < 6; i += 1) {
    await userEvent.keyboard("{ArrowDown}");
  }
  await expect.element(mango).toHaveAttribute("data-active-item");
  await expectAtScrollportBottom(listbox, mango);

  await userEvent.keyboard("w");

  await expect.element(watermelon).toHaveAttribute("data-active-item");
  await expectAtScrollportBottom(listbox, watermelon);

  await userEvent.keyboard("{Escape}");
  await expect.element(listbox).not.toBeInTheDocument();
  select.element().focus();
  await userEvent.keyboard("{Enter}");
  await expect.element(select).toHaveAttribute("aria-expanded", "true");
  await expect.element(mango).toHaveAttribute("data-active-item");
  await expectVerticallyCentered(listbox, mango);
});

test("keeps a late-mounted selected item nearest-edge aligned", async () => {
  await page.getByRole("combobox", { name: "Virtualized fruit" }).click();
  const listbox = page.getByRole("listbox", { name: "Virtualized fruit" });
  await userEvent.keyboard("{End}");
  const watermelon = page.getByRole("option", { name: "Watermelon" });
  await expect.element(watermelon).toHaveAttribute("data-active-item");
  await expectAtScrollportBottom(listbox, watermelon);
});

test("keeps the centered item visible across both axes", async () => {
  await page.getByRole("combobox", { name: "Two-axis fruit" }).click();

  const listbox = page.getByRole("listbox", { name: "Two-axis fruit" });
  const mango = page.getByRole("option", { name: "Mango" });
  await expect.element(mango).toHaveAttribute("data-active-item");
  await expectVerticallyCentered(listbox, mango);
  await expectHorizontallyVisible(listbox, mango);
});

test("keeps the selected item visible through an inline scrollport", async () => {
  await page.getByRole("combobox", { name: "Nested-inline fruit" }).click();

  const listbox = page.getByRole("listbox", { name: "Nested-inline fruit" });
  const scrollport = listbox.element().parentElement;
  assert.isNotNull(scrollport);
  const popover = page.elementLocator(scrollport);
  const mango = page.getByRole("option", { name: "Mango" });
  await expect.element(mango).toHaveAttribute("data-active-item");
  await expectHorizontallyVisible(popover, mango);
});

for (const direction of ["LTR", "RTL"] as const) {
  test(`keeps the start of an oversized ${direction} item visible`, async () => {
    const label = `Oversized ${direction} fruit`;
    await page.getByRole("combobox", { name: label }).click();

    const listbox = page.getByRole("listbox", { name: label });
    const mango = page.getByRole("option", { name: "Mango" });
    await expect.element(mango).toHaveAttribute("data-active-item");
    await expectVerticallyCentered(listbox, mango);
    await expectAtInlineStart(listbox, mango);
  });
}

// https://github.com/ariakit/ariakit/issues/7011
test("centers the selected item in a nested list scrollport", async () => {
  const select = page.getByRole("combobox", {
    name: "Nested-list centered fruit",
  });
  select.element().scrollIntoView({ block: "nearest", inline: "nearest" });
  const scrollY = window.scrollY;
  const scroll = await recordScrollEvents();

  await select.click();

  const listbox = page.getByRole("listbox", {
    name: "Nested-list centered fruit",
  });
  const mango = page.getByRole("option", { name: "Mango" });
  await expect.element(mango).toHaveAttribute("data-active-item");
  await expectVerticallyCentered(listbox, mango);
  expect(window.scrollY).toBe(scrollY);
  expect(await scroll.events()).not.toContain("document");
});

// https://github.com/ariakit/ariakit/issues/7011
test("keeps the selected item visible through nested scrollports", async () => {
  await page
    .getByRole("combobox", { name: "Nested-scrollports fruit" })
    .click();

  const listbox = page.getByRole("listbox", {
    name: "Nested-scrollports fruit",
  });
  const scrollport = listbox.element().parentElement;
  assert.isNotNull(scrollport);
  const popover = page.elementLocator(scrollport);
  const mango = page.getByRole("option", { name: "Mango" });
  await expect.element(mango).toHaveAttribute("data-active-item");
  await expectInScrollport(listbox, mango);
  await expectInScrollport(popover, mango);
});

// https://github.com/ariakit/ariakit/issues/7011
test("falls back to the page scrollport when the popup cannot scroll", async () => {
  const select = page.getByRole("combobox", { name: "Page-scroll fruit" });
  select.element().scrollIntoView({ block: "nearest", inline: "nearest" });
  const scrollY = window.scrollY;

  await select.click();

  const watermelon = page.getByRole("option", { name: "Watermelon" });
  await expect.element(watermelon).toHaveAttribute("data-active-item");
  await expect.element(watermelon).toBeInViewport();
  expect(window.scrollY).toBeGreaterThan(scrollY);
});

// https://github.com/ariakit/ariakit/issues/7011
test("centers the selected item with input-backed real focus", async () => {
  await page
    .getByRole("combobox", { name: "Centered filterable fruit" })
    .click();

  const listbox = page.getByRole("listbox");
  const mango = page.getByRole("option", { name: "Mango" });
  await expect
    .element(
      page.getByRole("combobox", { name: "Search Centered filterable fruit" }),
    )
    .toHaveFocus();
  await expectVerticallyCentered(listbox, mango);
});

// https://github.com/ariakit/ariakit/issues/7011
test("centers the selected item with roving tabindex", async () => {
  await page.getByRole("combobox", { name: "Roving centered fruit" }).click();

  const mango = page.getByRole("option", { name: "Mango" });
  await expect.element(mango).toHaveFocus();
  await expectVerticallyCentered(page.getByRole("listbox"), mango);
});

// https://github.com/ariakit/ariakit/issues/7011
test("centers the selected item in a scaled popup", async () => {
  await page.getByRole("combobox", { name: "Scaled centered fruit" }).click();

  const listbox = page.getByRole("listbox");
  const mango = page.getByRole("option", { name: "Mango" });
  await expect.element(mango).toHaveAttribute("data-active-item");
  await expectVerticallyCentered(listbox, mango);
});

// https://github.com/ariakit/ariakit/pull/6832
test("presents a far selected item with real focus", async () => {
  const select = page.getByRole("combobox", { name: "Filterable fruit" });
  const watermelon = page.getByRole("option", { name: "Watermelon" });
  await select.click();
  await expect.element(select).toHaveAttribute("aria-expanded", "true");
  await userEvent.keyboard("{Escape}");
  await expect.element(select).toHaveAttribute("aria-expanded", "false");
  await expect.element(page.getByRole("listbox")).not.toBeInTheDocument();
  window.scrollTo({ top: 100 });
  await expect.poll(() => window.scrollY).toBe(100);

  await select.click();
  await expect.element(select).toHaveAttribute("aria-expanded", "true");

  await expect
    .element(page.getByRole("combobox", { name: "Search Filterable fruit" }))
    .toHaveFocus();
  await expect.element(watermelon).toBeInViewport();
  expect(window.scrollY).toBe(100);
});

// https://github.com/ariakit/ariakit/pull/6832
test("cancels presentation when real focus moves", async () => {
  await page
    .getByRole("combobox", { name: "Focus moving filterable fruit" })
    .click();

  await expect
    .element(page.getByRole("option", { name: "Focus target" }))
    .toHaveFocus();
  // Focus has moved before the pending presentation callback can run. There is
  // no positive state for its cancellation, so wait through its checkpoint.
  await flushFrames();
  await expect
    .element(page.getByRole("option", { name: "Focus target" }))
    .toBeInViewport();
  await expect
    .element(page.getByRole("option", { name: "Watermelon" }))
    .not.toBeInViewport();
});

// https://github.com/ariakit/ariakit/issues/6986
test("cancels presentation when virtual focus leaves the popup", async () => {
  const select = page.getByRole("combobox", { name: "Escaping fruit" });
  const escapeTarget = page.getByRole("button", {
    name: "Escaping fruit focus target",
  });

  window.scrollTo({ top: 100 });
  await expect.poll(() => window.scrollY).toBe(100);
  // Clicking a select that isn't fully visible would scroll the page to reach
  // it, and that scroll would land inside the measurement below.
  await expect.element(select).toBeInViewport({ ratio: 1 });
  const scroll = await recordScrollEvents();

  await select.click();

  // Focus left the popup while it was still being positioned, so nothing may
  // pull it back and nothing may move the page on the way out. There is no
  // positive state for the pending presentation being abandoned, so wait
  // through its checkpoint before confirming focus stayed put.
  await expect.poll(() => escapeTarget.element().matches(":focus")).toBe(true);
  await flushFrames();
  await expect.poll(() => escapeTarget.element().matches(":focus")).toBe(true);
  expect(window.scrollY).toBe(100);
  expect(await scroll.events()).not.toContain("document");
});

// https://github.com/ariakit/ariakit/issues/7020
test("cancels the item handoff presentation when focus leaves an open popup", async () => {
  const select = page.getByRole("combobox", { name: "Page escaping fruit" });
  const escapeTarget = page.getByRole("button", {
    name: "Page escaping fruit focus target",
  });

  // Clicking a select that isn't fully visible would scroll the page to reach
  // it, and that scroll would land inside the measurement below.
  select.element().scrollIntoView({ block: "nearest", inline: "nearest" });
  await expect.element(select).toBeInViewport({ ratio: 1 });
  const scrollY = window.scrollY;
  const scroll = await recordScrollEvents();

  await select.click();

  // The popup stays open, so the presentation the item handoff scheduled is
  // only abandoned if it sees the escape.
  await expect.poll(() => escapeTarget.element().matches(":focus")).toBe(true);
  // Placement is the gate a surviving request parks behind, so pin it rather
  // than trusting a frame flush to have covered it.
  await expect
    .element(page.getByRole("listbox"))
    .not.toHaveAttribute("data-placing");
  await expect.poll(() => escapeTarget.element().matches(":focus")).toBe(true);
  // The popup is still open and the marked item is still the active one, so
  // none of the three abandon reasons the request already honours can be what
  // stopped it.
  await expect.element(page.getByRole("listbox")).toBeVisible();
  await expect
    .element(page.getByRole("option", { name: "Watermelon" }))
    .toHaveAttribute("data-active-item");
  expect(window.scrollY).toBe(scrollY);
  expect(await scroll.events()).not.toContain("document");
  // And the marked item is still out of view, so the page really was the only
  // thing a surviving presentation could have scrolled.
  await expect
    .element(page.getByRole("option", { name: "Watermelon" }))
    .not.toBeInViewport();
});

// https://github.com/ariakit/ariakit/issues/7033
test("does not refocus after focus leaves an open popup", async () => {
  const select = page.getByRole("combobox", { name: "Focus escaping fruit" });
  const escapeTarget = page.getByRole("button", {
    name: "Focus escaping fruit focus target",
  });
  const focusHistory = page.getByRole("status", {
    name: "Focus escaping fruit focus history",
  });

  await expect.element(focusHistory).toHaveTextContent("none");

  await select.click();

  // The app moved focus out of the popup while it was opening.
  await expect.poll(() => escapeTarget.element().matches(":focus")).toBe(true);
  await expect
    .element(page.getByRole("listbox"))
    .not.toHaveAttribute("data-placing");
  // Dialog queues auto-focus after placement, and there is no positive state
  // for focus not being stolen once that microtask has run.
  await flushFrames();
  await expect.poll(() => escapeTarget.element().matches(":focus")).toBe(true);
  await expect.element(page.getByRole("listbox")).toBeVisible();
  await expect.element(focusHistory).toHaveTextContent("input → focus target");
});

// https://github.com/ariakit/ariakit/issues/7033
test("does not refocus an external focus trap", async () => {
  const select = page.getByRole("combobox", {
    name: "Focus trap escaping fruit",
  });
  const escapeTarget = page.getByRole("button", {
    name: "Focus trap escaping fruit focus target",
  });
  const focusHistory = page.getByRole("status", {
    name: "Focus trap escaping fruit focus history",
  });

  await expect.element(focusHistory).toHaveTextContent("none");

  await select.click();

  await expect.poll(() => escapeTarget.element().matches(":focus")).toBe(true);
  await expect
    .element(page.getByRole("listbox"))
    .not.toHaveAttribute("data-placing");
  // Dialog queues auto-focus after placement, and there is no positive state
  // for focus not being stolen once that microtask has run.
  await flushFrames();
  await expect.poll(() => escapeTarget.element().matches(":focus")).toBe(true);
  await expect.element(page.getByRole("listbox")).toBeVisible();
  await expect.element(focusHistory).toHaveTextContent("input → focus target");
});

// https://github.com/ariakit/ariakit/issues/7033
test("does not refocus after native auto-focus moves focus into a shadow root", async () => {
  const disclosure = page.getByRole("button", {
    name: "Native auto-focus dialog",
  });
  const escapeTarget = page.getByRole("textbox", {
    name: "Native auto-focus shadow target",
  });
  const focusHistory = page.getByRole("status", {
    name: "Native auto-focus history",
  });

  await expect.element(focusHistory).toHaveTextContent("none");
  await expect.element(escapeTarget).toBeVisible();

  await disclosure.click();

  // React runs native auto-focus before layout effects. The input's focus
  // handler moves focus out synchronously, before Dialog can install a DOM
  // listener to observe that the dialog had already received focus.
  await expect.poll(() => escapeTarget.element().matches(":focus")).toBe(true);
  // Dialog's queued auto-focus has no observable completion marker, so cross
  // its frame checkpoint before asserting that focus remained outside.
  await flushFrames();
  await expect.poll(() => escapeTarget.element().matches(":focus")).toBe(true);
  await expect.element(focusHistory).toHaveTextContent("input → shadow target");
});

// https://github.com/ariakit/ariakit/issues/7033
test("honors initial focus when the dialog is inside a shadow root", async () => {
  const focusHistory = page.getByRole("status", {
    name: "Shadow-root dialog focus history",
  });
  const disclosure = page.getByRole("button", {
    name: "Open shadow-root focus dialog",
  });

  await expect.element(focusHistory).toHaveTextContent("none");
  await expect.element(disclosure).toBeEnabled();

  await disclosure.click();

  const input = page.getByRole("textbox", {
    name: "Shadow-root initial focus field",
  });
  await expect.poll(() => input.element().matches(":focus")).toBe(true);
  await expect
    .element(page.getByRole("dialog", { name: "Shadow-root focus dialog" }))
    .toBeVisible();
  await expect
    .element(focusHistory)
    .toHaveTextContent("app focus → initial focus");
});

// https://github.com/ariakit/ariakit/issues/7033
test("honors initial focus after focus enters a contained iframe", async () => {
  const frame = page.frameLocator(
    page.getByCss("iframe[title='Initial focus frame']"),
  );
  const focusHistory = page.getByRole("status", {
    name: "Iframe dialog focus history",
  });
  const disclosure = page.getByRole("button", {
    name: "Open iframe focus dialog",
  });

  await expect.element(focusHistory).toHaveTextContent("none");
  await expect.element(disclosure).toBeEnabled();

  await disclosure.click();

  await expect
    .element(page.getByRole("textbox", { name: "Iframe initial focus field" }))
    .toHaveFocus();
  await expect
    .element(page.getByRole("dialog", { name: "Iframe focus dialog" }))
    .toBeVisible();
  await expect
    .element(frame.getByRole("textbox", { name: "Iframe app focus field" }))
    .toBeVisible();
  await expect
    .element(focusHistory)
    .toHaveTextContent("dialog focus → iframe focus → initial focus");
});
