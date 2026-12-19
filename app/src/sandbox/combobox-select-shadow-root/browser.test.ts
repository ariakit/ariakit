import { expect, test } from "vitest";
import { page, userEvent } from "vitest/browser";
import { expectVerticallyCentered } from "#app/test-utils/browser/scroll.ts";

for (const label of ["Fruit", "Fruit without initial focus"]) {
  // https://github.com/ariakit/ariakit/issues/7641
  // https://github.com/ariakit/ariakit/pull/7855#discussion_r4245566718
  test(`moves the active item with arrow keys in a shadow root (${label})`, async () => {
    const select = page.getByRole("combobox", { name: label });
    await select.click();
    await expect.element(select).toHaveAttribute("aria-expanded", "true");
    await expect
      .element(page.getByRole("option", { name: "Lemon" }))
      .toHaveAttribute("data-active-item");
    await expect
      .element(page.getByRole("option", { name: "Lemon" }))
      .toHaveAttribute("data-focus", "true");
    await expect.poll(() => select.element().matches(":focus")).toBe(true);

    await userEvent.keyboard("{ArrowUp}");
    await expect
      .element(page.getByRole("option", { name: "Kumquat" }))
      .toHaveAttribute("data-active-item");
    await expect
      .element(page.getByRole("option", { name: "Kumquat" }))
      .toHaveAttribute("data-focus", "true");
    await expect
      .element(page.getByRole("option", { name: "Lemon" }))
      .not.toHaveAttribute("data-focus");
    await userEvent.keyboard("{ArrowDown}");
    await userEvent.keyboard("{ArrowDown}");
    await expect
      .element(page.getByRole("option", { name: "Lime" }))
      .toHaveAttribute("data-active-item");
    await expect
      .element(page.getByRole("option", { name: "Lime" }))
      .toHaveAttribute("data-focus", "true");
    await expect
      .element(page.getByRole("option", { name: "Kumquat" }))
      .not.toHaveAttribute("data-focus");
    await expect.poll(() => select.element().matches(":focus")).toBe(true);
  });

  // https://github.com/ariakit/ariakit/issues/7641
  test(`closes the popup with Escape in a shadow root (${label})`, async () => {
    const select = page.getByRole("combobox", { name: label });
    await select.click();
    await expect.element(select).toHaveAttribute("aria-expanded", "true");

    await userEvent.keyboard("{Escape}");
    await expect.element(select).toHaveAttribute("aria-expanded", "false");
    await expect.element(page.getByRole("listbox")).toHaveLength(0);
    await expect.poll(() => select.element().matches(":focus")).toBe(true);
  });
}

// The select keeps focus while its searchable popup is open, so Escape starts
// on the select, not on the search input inside the popup.
for (const label of ["Searchable fruit", "Portaled searchable fruit"]) {
  // https://github.com/ariakit/ariakit/issues/7671
  test(`closes the searchable popup with Escape in a shadow root (${label})`, async () => {
    const select = page.getByRole("combobox", { name: label });
    await select.click();
    await expect.element(select).toHaveAttribute("aria-expanded", "true");
    await expect
      .element(page.getByRole("dialog", { name: `${label} options` }))
      .toBeVisible();
    await expect.poll(() => select.element().matches(":focus")).toBe(true);

    await userEvent.keyboard("{Escape}");
    await expect.element(select).toHaveAttribute("aria-expanded", "false");
    await expect
      .element(page.getByRole("dialog", { name: `${label} options` }))
      .not.toBeInTheDocument();
    await expect.poll(() => select.element().matches(":focus")).toBe(true);
  });
}

// https://github.com/ariakit/ariakit/issues/7641
test("centers a new selection when a focused select in a shadow root reopens a popup without initial focus", async () => {
  const select = page.getByRole("combobox", {
    name: "Fruit without initial focus",
  });
  const pineapple = page.getByRole("option", { name: "Pineapple" });
  await select.click();
  await expectVerticallyCentered(
    page.getByRole("listbox"),
    page.getByRole("option", { name: "Lemon" }),
  );
  for (let i = 0; i < 10; i += 1) {
    await userEvent.keyboard("{ArrowDown}");
  }
  await expect.element(pineapple).toHaveAttribute("data-active-item");
  await userEvent.keyboard("{Enter}");
  await expect.element(select).toHaveAttribute("aria-expanded", "false");
  await expect.element(select).toHaveTextContent("Pineapple");

  // The select keeps focus while its popup is closed, so this reopen fires no
  // focus event, and the list stays where the previous open left it.
  await select.click();
  await expect.element(select).toHaveAttribute("aria-expanded", "true");
  await expect.element(pineapple).toHaveAttribute("data-active-item");
  await expectVerticallyCentered(page.getByRole("listbox"), pineapple);
  await expect.poll(() => select.element().matches(":focus")).toBe(true);
});

// The searchable popup is portaled out of the shadow root, so its search input,
// the composite element there, is in the document.
const heldSelects = [
  { label: "Held fruit", popupRole: "listbox" },
  { label: "Held searchable fruit", popupRole: "dialog" },
] as const;

for (const { label, popupRole } of heldSelects) {
  // Inside a shadow root, the document reports the shadow host as the focused
  // element, so a presentation that checks focus there can't see focus moving
  // to another control in the same shadow root.
  // https://github.com/ariakit/ariakit/pull/7655#discussion_r4119860242
  test(`abandons the reopen presentation when focus moves elsewhere in the shadow root (${label})`, async () => {
    const select = page.getByRole("combobox", { name: label });
    const popup = page.getByRole(popupRole, { name: `${label} options` });
    const finish = page.getByRole("button", {
      name: `Finish ${label} positioning`,
    });
    // Opening a select that already has focus is the path that presents the
    // selected item without a focus event.
    await expect.element(select).toBeVisible();
    select.element().focus();
    await select.click();
    await expect.element(select).toHaveAttribute("aria-expanded", "true");
    await expect.element(popup).toHaveAttribute("data-placing");
    expect(popup.element().scrollTop).toBe(0);

    // Clicking the button moves focus before its click handler finishes
    // positioning, which is what would wake the pending presentation.
    await finish.click();
    await expect.poll(() => finish.element().matches(":focus")).toBe(true);
    // The store wakes the presentation synchronously when positioning ends,
    // before React removes this attribute, so the scroll has run by now.
    await expect.element(popup).not.toHaveAttribute("data-placing");
    expect(popup.element().scrollTop).toBe(0);
    await expect
      .element(page.getByRole("option", { name: "Lemon" }))
      .not.toBeInViewport();
  });
}
