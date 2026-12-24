import { expect, test } from "vitest";
import { page, userEvent } from "vitest/browser";

const input = page.getByRole("combobox", { name: "Your favorite fruit" });
const listbox = page.getByRole("listbox");

test("autocomplete on arrow down key", async () => {
  await userEvent.tab();
  await expect.element(listbox).not.toBeInTheDocument();
  await expect.element(input).toHaveFocus();
  await userEvent.keyboard("a");
  await expect.element(listbox).toBeVisible();
  await userEvent.keyboard("{ArrowDown}");
  await expect.element(input).toHaveValue("Apple");
});

test("autocomplete on arrow up key", async () => {
  await userEvent.tab();
  await expect.element(listbox).not.toBeInTheDocument();
  await expect.element(input).toHaveFocus();
  await userEvent.keyboard("w");
  await expect.element(listbox).toBeVisible();
  await userEvent.keyboard("{ArrowUp}");
  await expect.element(input).toHaveValue("Watermelon");
});

test("clicking on combobox input makes the inline autocomplete the value", async () => {
  await userEvent.tab();
  await userEvent.keyboard("w");
  await userEvent.keyboard("{ArrowUp}");
  await input.click();
  await expect.element(input).toHaveValue("Watermelon");
});

// https://github.com/ariakit/ariakit/issues/9056
test("does not complete a tag that was just deselected when its ID changes", async () => {
  const combobox = page.getByRole("combobox", { name: "Tags" });
  await combobox.click();
  await userEvent.keyboard("A{ArrowDown}");
  const apple = page
    .getByRole("group", { name: "Recent" })
    .getByRole("option", { name: "Apple" });
  await expect.element(apple).toHaveAttribute("aria-selected", "true");
  await userEvent.keyboard("{Enter}");
  await expect.element(apple).toHaveAttribute("aria-selected", "false");
  await expect
    .element(combobox)
    .toHaveAttribute("aria-activedescendant", "Recent-Apple-unselected");
  await expect.element(combobox).toHaveValue("A");

  // Another option can complete the value, also when it has the same one.
  await userEvent.keyboard("{ArrowDown}");
  await expect
    .element(combobox)
    .toHaveAttribute("aria-activedescendant", "All-tags-Apple-unselected");
  await expect.element(combobox).toHaveValue("Apple");
});

// https://github.com/ariakit/ariakit/pull/9061#discussion_r5044252530
test("does not complete a tag that was just deselected when another tag is added", async () => {
  const combobox = page.getByRole("combobox", { name: "Tags" });
  await combobox.click();
  await userEvent.keyboard("A{ArrowDown}");
  const recentTags = page.getByRole("group", { name: "Recent" });
  const allTags = page.getByRole("group", { name: "All tags" });
  const apple = recentTags.getByRole("option", { name: "Apple" });
  await expect.element(apple).toHaveAttribute("aria-selected", "true");
  await userEvent.keyboard("{Enter}");
  await expect.element(apple).toHaveAttribute("aria-selected", "false");
  await page.getByRole("button", { name: "Add Orange" }).click();
  await expect
    .element(allTags.getByRole("option", { name: "Orange" }))
    .toHaveAttribute("aria-selected", "true");
  await expect.element(apple).toHaveAttribute("data-active-item");
  await expect.element(combobox).toHaveFocus();
  await expect.element(combobox).toHaveValue("A");
});

// https://github.com/ariakit/ariakit/pull/9061#discussion_r5044926959
test("completes an item that was just deselected in another list", async () => {
  const combobox = page.getByRole("combobox", { name: "List items" });
  const listbox = page.getByRole("listbox", { name: "List items" });
  const apple = listbox.getByRole("option", { name: "Apple" });
  await combobox.click();
  await userEvent.keyboard("A{ArrowDown}");
  await expect.element(combobox).toHaveValue("Apple");

  await page.getByRole("button", { name: "Show work list" }).click();
  await userEvent.keyboard("A{ArrowDown}");
  await expect.element(apple).toHaveAttribute("aria-selected", "true");
  await userEvent.keyboard("{Enter}");
  await expect.element(apple).toHaveAttribute("aria-selected", "false");
  await expect.element(combobox).toHaveValue("A");

  await page.getByRole("button", { name: "Show home list" }).click();
  await expect.element(combobox).toHaveValue("Apple");
});

// https://github.com/ariakit/ariakit/pull/9061#discussion_r5042263053
test("completes a tag that was just deselected after a move to the same tag", async () => {
  const combobox = page.getByRole("combobox", { name: "Tag grid" });
  await combobox.click();
  await userEvent.keyboard("A{ArrowDown}");
  const apple = page
    .getByRole("grid", { name: "Tag grid" })
    .getByRole("gridcell", { name: "Apple" });
  await expect.element(apple).toHaveAttribute("aria-selected", "true");
  await userEvent.keyboard("{Enter}");
  await expect.element(apple).toHaveAttribute("aria-selected", "false");
  await expect.element(combobox).toHaveValue("A");
  await userEvent.keyboard("{Control>}{Home}{/Control}");
  await expect.element(apple).toHaveAttribute("data-active-item");
  await expect.element(combobox).toHaveValue("Apple");
});

// https://github.com/ariakit/ariakit/issues/9056
test.each(["Records", "Linked records"])(
  "keeps the completion when the ID of a controlled active option changes in %s",
  async (name) => {
    const combobox = page.getByRole("combobox", { name, exact: true });
    await combobox.click();
    await userEvent.keyboard("A{ArrowDown}");
    await expect
      .element(combobox)
      .toHaveAttribute(
        "aria-activedescendant",
        `${name.replace(" ", "-")}-record-Apple`,
      );
    await expect.element(combobox).toHaveValue("Apple");
    const apple = page
      .getByRole("listbox", { name, exact: true })
      .getByRole("option", { name: "Apple" });
    await expect.element(apple).toHaveAttribute("data-focus-visible");
  },
);

// Both lists stay in the page, so their options need different IDs.
// https://github.com/ariakit/ariakit/pull/9061#discussion_r5044181038
test("references an option of its own list in each input", async () => {
  for (const name of ["Records", "Linked records"]) {
    const combobox = page.getByRole("combobox", { name, exact: true });
    await combobox.click();
    await userEvent.keyboard("A{ArrowDown}");
    const apple = page
      .getByRole("listbox", { name, exact: true })
      .getByRole("option", { name: "Apple" });
    await expect
      .element(apple)
      .toHaveAttribute("id", expect.stringMatching(/record-Apple$/));
    await expect
      .element(combobox)
      .toHaveAttribute("aria-activedescendant", apple.element().id);
    expect(document.getElementById(apple.element().id)).toBe(apple.element());
  }
});
