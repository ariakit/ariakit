import { expect, test } from "vitest";
import { page, userEvent } from "vitest/browser";

// The combobox popover sets its own tree snapshot key so it reads the element
// tree again when tags render. A caller's key used to replace that one, so a
// tag list that mounted while the popup was open stayed out of the tree the
// popup captured, and the popup read the new tag as a nested popup of its own
// instead of an element outside it.
// https://github.com/ariakit/ariakit/issues/7330
test("popup's own tree snapshot key survives the caller's key", async () => {
  await userEvent.tab();
  await expect
    .element(page.getByRole("combobox", { name: "Invitees" }))
    .toHaveFocus();
  await userEvent.keyboard("{ArrowDown}");
  await expect
    .element(page.getByRole("listbox", { name: "Suggestions" }))
    .toBeVisible();
  await expect
    .element(page.getByRole("listbox", { name: "Invitees" }))
    .not.toBeInTheDocument();

  await page.getByRole("option", { name: "Irene Petrov" }).click();

  await expect
    .element(page.getByRole("listbox", { name: "Suggestions" }))
    .toBeVisible();
  const tag = page
    .getByRole("listbox", { name: "Invitees" })
    .getByRole("option", { name: "Irene Petrov" });

  await tag.click();

  await expect
    .element(page.getByRole("listbox", { name: "Suggestions" }))
    .not.toBeInTheDocument();
});

// The caller's key has to keep working alongside the popup's own key, the same
// way the menu carries a caller's key alongside the one it sets for its
// disclosure.
// https://github.com/ariakit/ariakit/pull/7303#discussion_r3887846878
test("caller's tree snapshot key still refreshes the tree", async () => {
  await userEvent.tab();
  await expect
    .element(page.getByRole("combobox", { name: "Invitees" }))
    .toHaveFocus();
  await userEvent.keyboard("{ArrowDown}");
  await expect
    .element(page.getByRole("listbox", { name: "Suggestions" }))
    .toBeVisible();
  await expect
    .element(page.getByRole("button", { name: "Copy invite link" }))
    .not.toBeInTheDocument();

  await page.getByRole("option", { name: "Invite by link" }).click();

  await expect
    .element(page.getByRole("listbox", { name: "Suggestions" }))
    .toBeVisible();
  await expect
    .element(page.getByRole("button", { name: "Copy invite link" }))
    .toBeInTheDocument();

  await page.getByRole("button", { name: "Copy invite link" }).click();

  await expect
    .element(page.getByRole("status"))
    .toMatchTextContent("Link copied");
  await expect
    .element(page.getByRole("listbox", { name: "Suggestions" }))
    .not.toBeInTheDocument();
});
