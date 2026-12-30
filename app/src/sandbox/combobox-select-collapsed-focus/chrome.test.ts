import { expect, test } from "vitest";
import { page, userEvent } from "vitest/browser";
import { flushFrames } from "#app/test-utils/browser.ts";

// https://github.com/ariakit/ariakit/issues/7093
// Withholding focus must not also withhold the rest of the presentation: a list
// that is already on screen still belongs at the active item.
test("typeahead scrolls a collapsed list to the active item", async () => {
  const select = page.getByRole("combobox", { name: "Code" });
  const list = page.getByRole("listbox", { name: "Code options" });
  const scrollTop = () => list.element().scrollTop;

  select.element().focus();
  expect(scrollTop()).toBe(0);
  await userEvent.keyboard("z");

  const zulu = page.getByRole("option", { name: "Zulu" });
  await expect.element(zulu).toHaveAttribute("data-active-item");
  await expect.poll(scrollTop).toBeGreaterThan(0);
  await expect.element(zulu).toBeInViewport();
  await expect.element(select).toHaveFocus();
});

const labels = ["Fruit", "Fruit without virtual focus"];
const hoverLabels = ["Hover fruit", "Callback hover fruit"];

for (const label of labels) {
  // https://github.com/ariakit/ariakit/issues/7093
  test(`${label}: a collapsed select never focuses its list`, async () => {
    const select = page.getByRole("combobox", { name: label });
    const list = page.getByRole("listbox", { name: `${label} options` });
    const focusedOptions = page.getByRole("status", {
      name: `${label} focused options`,
    });

    select.element().focus();

    await expect.element(select).toHaveAttribute("aria-expanded", "false");
    // Cross the queued presentation and the following passive effects before
    // checking that no option received focus.
    await flushFrames();
    await expect.element(select).toHaveFocus();
    await expect.element(focusedOptions).toHaveTextContent("none");

    await userEvent.keyboard("g");

    await expect.element(select).toMatchTextContent("Grape");
    await expect
      .element(list.getByRole("option", { name: "Grape" }))
      .toHaveAttribute("data-active-item");
    await expect.element(select).toHaveFocus();
    await expect.element(select).toHaveAttribute("aria-expanded", "false");
    await expect.element(focusedOptions).toHaveTextContent("none");

    // Opening the list is what turns its items into focus targets, so this also
    // shows that the recorder fires when an item really is focused.
    await userEvent.keyboard("{ArrowDown}");

    await expect.element(select).toHaveAttribute("aria-expanded", "true");
    await expect
      .element(list.getByRole("option", { name: "Grape" }))
      .toHaveAttribute("data-active-item");
    await expect.element(focusedOptions).toHaveTextContent("Grape");
  });
}

// https://github.com/ariakit/ariakit/issues/7093
// Only virtual focus asks for the active item when the select itself is
// focused, which happens while the list is still closed. That request is the
// one that has to survive until the list opens, so a pointer open with no move
// before it still presents the item.
test("opening the collapsed select with a pointer presents its item", async () => {
  const select = page.getByRole("combobox", { name: "Fruit" });

  await select.click();

  await expect.element(select).toHaveAttribute("aria-expanded", "true");
  await expect
    .element(page.getByRole("status", { name: "Fruit focused options" }))
    .toHaveTextContent("Apple");
});

// https://github.com/ariakit/ariakit/issues/7093
// Focusing the collapsed select leaves a presentation waiting for the list to
// open. Picking another option before that happens has to retire it, or opening
// the list would present the option that was active on focus.
test("picking an option before opening retires the pending presentation", async () => {
  const select = page.getByRole("combobox", { name: "Code" });
  select.element().focus();
  await page.getByRole("option", { name: "Alpha 25" }).click();
  await expect.element(select).toMatchTextContent("Alpha 25");

  await select.click();

  await expect.element(select).toHaveAttribute("aria-expanded", "true");
  await expect
    .element(page.getByRole("option", { name: "Alpha 25" }))
    .toHaveAttribute("data-active-item");
});

// https://github.com/ariakit/ariakit/pull/7098#discussion_r3742291859
// Withholding belongs to the widget that owns focus. A move made from outside
// keeps presenting immediately, so the focus it moves is attributable to that
// call instead of landing on whoever is focused when the list next opens.
test("a move from outside the widget still presents immediately", async () => {
  const openList = page.getByRole("button", { name: "Open stage list" });

  await page.getByRole("button", { name: "Apply stage preset" }).click();

  await expect
    .element(page.getByRole("option", { name: "Final" }))
    .toHaveFocus();
  await expect
    .element(page.getByRole("combobox", { name: "Stage" }))
    .toHaveAttribute("aria-expanded", "false");

  await openList.click();

  await expect
    .element(page.getByRole("combobox", { name: "Stage" }))
    .toHaveAttribute("aria-expanded", "true");
  await expect.element(openList).toHaveFocus();
});

// https://github.com/ariakit/ariakit/pull/7098#discussion_r3742291859
// Once focus is on an option, moving between options is navigation inside the
// list, not focus leaving the control, so the focus ring has to keep up with
// the active item even though the list is collapsed.
test("arrow keys keep moving focus between options in a collapsed list", async () => {
  const list = page.getByRole("listbox", { name: "Stage options" });
  const draft = list.getByRole("option", { name: "Draft" });
  await draft.click();
  await expect.element(draft).toHaveFocus();
  await expect
    .element(page.getByRole("combobox", { name: "Stage" }))
    .toHaveAttribute("aria-expanded", "false");

  await userEvent.keyboard("{ArrowDown}");

  const review = list.getByRole("option", { name: "Review" });
  await expect.element(review).toHaveAttribute("data-active-item");
  await expect.element(review).toHaveFocus();
});

for (const label of hoverLabels) {
  // https://github.com/ariakit/ariakit/issues/7118
  test(`${label}: hovering an option in a collapsed list changes nothing`, async () => {
    const select = page.getByRole("combobox", { name: label });
    const list = page.getByRole("listbox", { name: `${label} options` });
    const grape = list.getByRole("option", { name: "Grape" });
    const other = page.getByRole("button", { name: `${label} other control` });

    await other.click();
    await expect.element(other).toHaveFocus();

    // `hover` settles the DOM before resolving, so the assertions below run
    // after any activation the mousemove handler committed.
    await grape.hover();

    await expect.element(select).toHaveAttribute("aria-expanded", "false");
    await expect.element(grape).not.toHaveAttribute("data-active-item");
    await expect.element(other).toHaveFocus();
  });

  // https://github.com/ariakit/ariakit/issues/7118
  // The gate is about the closed list, not about the authored value, so the
  // same item still takes hover once the select opens.
  test(`${label}: hovering an option activates it once the list opens`, async () => {
    const select = page.getByRole("combobox", { name: label });
    const list = page.getByRole("listbox", { name: `${label} options` });
    const grape = list.getByRole("option", { name: "Grape" });

    await select.click();
    await expect.element(select).toHaveAttribute("aria-expanded", "true");

    await grape.hover();

    await expect.element(grape).toHaveAttribute("data-active-item");
  });
}

// https://github.com/ariakit/ariakit/issues/7118
// The other hover direction: after the list closes by clicking an option,
// moving the pointer off that option must not clear the active item or move
// focus while the list is collapsed.
test("hover end on a collapsed list keeps the active item", async () => {
  const select = page.getByRole("combobox", { name: "Hover fruit" });
  const list = page.getByRole("listbox", { name: "Hover fruit options" });
  const grape = list.getByRole("option", { name: "Grape" });
  const other = page.getByRole("button", { name: "Hover fruit other control" });

  await select.click();
  await expect.element(select).toHaveAttribute("aria-expanded", "true");
  await grape.hover();
  await expect.element(grape).toHaveAttribute("data-active-item");

  await grape.click();
  await expect.element(select).toHaveAttribute("aria-expanded", "false");
  await expect.element(grape).toHaveAttribute("data-active-item");
  // Clicking an option in an always-visible list leaves DOM focus on it even as
  // the list collapses, so the hover end below starts from the option.
  await expect.element(grape).toHaveFocus();

  await other.hover();

  await expect.element(grape).toHaveAttribute("data-active-item");
  await expect.element(grape).toHaveFocus();
});

// https://github.com/ariakit/ariakit/issues/7118
// The closed gate must keep the authored callback from running at all: this one
// moves the composite from inside the predicate, so merely invoking it while
// collapsed would activate the item and steal focus.
test("a side-effectful callback does nothing on a collapsed list", async () => {
  const select = page.getByRole("combobox", { name: "Move hover fruit" });
  const list = page.getByRole("listbox", { name: "Move hover fruit options" });
  const grape = list.getByRole("option", { name: "Grape" });
  const other = page.getByRole("button", {
    name: "Move hover fruit other control",
  });

  await other.click();
  await expect.element(other).toHaveFocus();

  await grape.hover();

  await expect.element(select).toHaveAttribute("aria-expanded", "false");
  await expect.element(grape).not.toHaveAttribute("data-active-item");
  await expect.element(other).toHaveFocus();
});

// https://github.com/ariakit/ariakit/issues/7118
// The gate is about the closed list: the same side-effectful callback keeps
// working once the select opens.
test("a side-effectful callback activates the option once the list opens", async () => {
  const select = page.getByRole("combobox", { name: "Move hover fruit" });
  const list = page.getByRole("listbox", { name: "Move hover fruit options" });
  const grape = list.getByRole("option", { name: "Grape" });

  await select.click();
  await expect.element(select).toHaveAttribute("aria-expanded", "true");

  await grape.hover();

  await expect.element(grape).toHaveAttribute("data-active-item");
});

// https://github.com/ariakit/ariakit/issues/7118
// The open state must be re-read after the authored callback runs: this one
// closes the list from inside the predicate and still returns true, so a stale
// pre-check result would activate the item and steal focus right as the list
// collapses.
test("a callback that closes the list on hover activates nothing", async () => {
  const select = page.getByRole("combobox", { name: "Hide hover fruit" });
  const list = page.getByRole("listbox", { name: "Hide hover fruit options" });
  const banana = list.getByRole("option", { name: "Banana" });
  const other = page.getByRole("button", {
    name: "Open hide hover fruit list",
  });

  await other.click();
  await expect.element(other).toHaveFocus();
  await expect.element(select).toHaveAttribute("aria-expanded", "true");

  await banana.hover();

  await expect.element(select).toHaveAttribute("aria-expanded", "false");
  await expect.element(banana).not.toHaveAttribute("data-active-item");
  await expect.element(other).toHaveFocus();
});

// https://github.com/ariakit/ariakit/issues/7118
// The default predicate is part of the same contract: with no authored
// focusOnHover, hovering an option in a collapsed list changes nothing.
test("default hover on a collapsed list changes nothing", async () => {
  const select = page.getByRole("combobox", { name: "Fruit" });
  const list = page.getByRole("listbox", { name: "Fruit options" });
  const grape = list.getByRole("option", { name: "Grape" });

  await grape.hover();

  await expect.element(select).toHaveAttribute("aria-expanded", "false");
  await expect.element(grape).not.toHaveAttribute("data-active-item");
  await expect
    .element(page.getByRole("status", { name: "Fruit focused options" }))
    .toHaveTextContent("none");
});

// https://github.com/ariakit/ariakit/issues/7118
// Without ComboboxSelect the default stays false even while the list is open,
// so hover only activates an item when the consumer opts in.
test("default hover in an open plain combobox activates nothing", async () => {
  const combobox = page.getByRole("combobox", { name: "Filter" });
  const list = page.getByRole("listbox", { name: "Filter options" });
  const grape = list.getByRole("option", { name: "Grape" });

  await combobox.click();
  await expect.element(combobox).toHaveAttribute("aria-expanded", "true");

  await grape.hover();

  await expect.element(grape).not.toHaveAttribute("data-active-item");
  await expect.element(combobox).toHaveFocus();
});

// https://github.com/ariakit/ariakit/issues/7093
test("a collapsed combobox input never focuses its list", async () => {
  const combobox = page.getByRole("combobox", { name: "Filter" });

  combobox.element().focus();
  // The presentation is queued in a microtask, so cross a macrotask before
  // asserting that nothing focused an item.
  await flushFrames();

  await expect.element(combobox).toHaveFocus();
  await expect.element(combobox).toHaveAttribute("aria-expanded", "false");
  await expect
    .element(page.getByRole("status", { name: "Filter focused options" }))
    .toHaveTextContent("none");
});
