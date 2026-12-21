import { describe, expect, test } from "vitest";
import { page, userEvent } from "vitest/browser";
import { flushFrames } from "#app/test-utils/browser.ts";

for (const label of ["Mounted fruit", "Unmounted fruit"]) {
  describe(label, () => {
    test("click activates the selected item", async () => {
      const select = page.getByRole("combobox", { name: label });
      await select.click();

      const orange = page.getByRole("option", { name: "Orange" });
      await expect.element(orange).toHaveAttribute("data-active-item");
      await expect
        .element(select)
        .toHaveAttribute("aria-activedescendant", orange.element().id);
    });

    for (const key of ["Enter", "Space", "ArrowDown", "ArrowUp"]) {
      test(`${key} activates the selected item`, async () => {
        const select = page.getByRole("combobox", { name: label });
        select.element().focus();
        await userEvent.keyboard(`{${key}}`);

        const orange = page.getByRole("option", { name: "Orange" });
        await expect.element(orange).toHaveAttribute("data-active-item");
        await expect
          .element(select)
          .toHaveAttribute("aria-activedescendant", orange.element().id);
      });
    }
  });
}

describe("Status", () => {
  // https://github.com/ariakit/ariakit/pull/6832#discussion_r3648996674
  test("arrow keys move through the items after clicking to open", async () => {
    const select = page.getByRole("combobox", { name: "Status" });
    await select.click();

    await expect
      .element(page.getByRole("listbox", { name: "Status" }))
      .toBeVisible();
    await expect.element(select).toHaveFocus();
    await expect.element(select).not.toHaveAttribute("aria-activedescendant");

    await userEvent.keyboard("{ArrowDown}");
    const draft = page.getByRole("option", { name: "Draft" });
    await expect.element(draft).toHaveAttribute("data-active-item");
    await expect
      .element(select)
      .toHaveAttribute("aria-activedescendant", draft.element().id);

    await userEvent.keyboard("{ArrowDown}");
    const published = page.getByRole("option", { name: "Published" });
    await expect.element(published).toHaveAttribute("data-active-item");
    await expect
      .element(select)
      .toHaveAttribute("aria-activedescendant", published.element().id);
    await expect.element(draft).not.toHaveAttribute("data-active-item");

    await userEvent.keyboard("{Enter}");
    await expect.element(published).toHaveAttribute("aria-selected", "true");
    await expect.element(select).toHaveTextContent("Published");
  });

  // https://github.com/ariakit/ariakit/pull/6832#discussion_r3648996674
  test("arrow keys move through the items after opening with Enter", async () => {
    const select = page.getByRole("combobox", { name: "Status" });
    select.element().focus();
    await userEvent.keyboard("{Enter}");

    await expect
      .element(page.getByRole("listbox", { name: "Status" }))
      .toBeVisible();
    await expect.element(select).not.toHaveAttribute("aria-activedescendant");

    await userEvent.keyboard("{ArrowDown}");
    await expect
      .element(page.getByRole("option", { name: "Draft" }))
      .toHaveAttribute("data-active-item");
    await expect
      .element(select)
      .toHaveAttribute(
        "aria-activedescendant",
        page.getByRole("option", { name: "Draft" }).element().id,
      );

    await userEvent.keyboard("{ArrowDown}");
    await expect
      .element(page.getByRole("option", { name: "Published" }))
      .toHaveAttribute("data-active-item");
    await expect
      .element(select)
      .toHaveAttribute(
        "aria-activedescendant",
        page.getByRole("option", { name: "Published" }).element().id,
      );

    await userEvent.keyboard("{ArrowUp}");
    await expect
      .element(page.getByRole("option", { name: "Draft" }))
      .toHaveAttribute("data-active-item");
    await expect
      .element(select)
      .toHaveAttribute(
        "aria-activedescendant",
        page.getByRole("option", { name: "Draft" }).element().id,
      );
    await expect.element(select).toHaveFocus();
  });
});

for (const label of [
  "Dismissible status",
  "Multiple dismissible status",
  "Real-focus dismissible status",
]) {
  describe(label, () => {
    const realFocus = label.startsWith("Real-focus");

    for (const open of ["click", "Enter", "ArrowDown"]) {
      // https://github.com/ariakit/ariakit/issues/7626
      test(`arrow keys move through the items after opening with ${open} and nothing selected`, async () => {
        const select = page.getByRole("combobox", { name: label });
        if (open === "click") {
          await select.click();
        } else {
          select.element().focus();
          await userEvent.keyboard(`{${open}}`);
        }

        // The dismiss button comes before the list, so it's the popup's first
        // tabbable element.
        const dialog = page.getByRole("dialog", { name: `${label} options` });
        await expect.element(dialog).toBeVisible();
        await expect.element(dialog).not.toHaveAttribute("data-placing");
        // Dialog queues auto-focus after placement, and there is no positive
        // state for focus staying out of the dismiss button once that microtask
        // has run.
        await flushFrames();
        await expect.element(select).toHaveFocus();
        await expect
          .element(select)
          .not.toHaveAttribute("aria-activedescendant");

        await userEvent.keyboard("{ArrowDown}");
        const listbox = page.getByRole("listbox", { name: `${label} options` });
        const draft = listbox.getByRole("option", { name: "Draft" });
        await expect.element(draft).toHaveAttribute("data-active-item");
        await expect.element(realFocus ? draft : select).toHaveFocus();

        await userEvent.keyboard("p");
        const published = listbox.getByRole("option", { name: "Published" });
        await expect.element(published).toHaveAttribute("data-active-item");
        await expect.element(realFocus ? published : select).toHaveFocus();
      });
    }
  });
}

// https://github.com/ariakit/ariakit/issues/7626
test("Portal status opens without an active item when nothing is selected", async () => {
  const select = page.getByRole("combobox", { name: "Portal status" });
  await select.click();

  const listbox = page.getByRole("listbox", { name: "Portal status" });
  await expect.element(listbox).toBeVisible();
  await expect.element(listbox).not.toHaveAttribute("data-placing");
  // Dialog queues auto-focus after placement, and there is no positive state
  // for the absence of an active item once that microtask has run.
  await flushFrames();
  await expect.element(select).toHaveFocus();
  await expect.element(select).not.toHaveAttribute("aria-activedescendant");

  await userEvent.keyboard("{ArrowDown}");
  await expect
    .element(listbox.getByRole("option", { name: "Draft" }))
    .toHaveAttribute("data-active-item");
  await expect
    .element(select)
    .toHaveAttribute(
      "aria-activedescendant",
      listbox.getByRole("option", { name: "Draft" }).element().id,
    );
});

// https://github.com/ariakit/ariakit/issues/7626
test("Real-focus multiple status keeps the item that typeahead activated before opening", async () => {
  const select = page.getByRole("combobox", {
    name: "Real-focus multiple status",
  });
  select.element().focus();
  await userEvent.keyboard("p");
  await expect.element(select).toHaveFocus();

  await userEvent.keyboard("{Enter}");
  const listbox = page.getByRole("listbox", {
    name: "Real-focus multiple status",
  });
  const published = listbox.getByRole("option", { name: "Published" });
  await expect.element(published).toHaveFocus();
  await expect.element(published).toHaveAttribute("data-active-item");

  await userEvent.keyboard("{ArrowDown}");
  const archived = listbox.getByRole("option", { name: "Archived" });
  await expect.element(archived).toHaveFocus();
  await expect.element(archived).toHaveAttribute("data-active-item");
});

describe("Vegetable", () => {
  const moves = [
    { name: "Typeahead", key: "c", item: "Carrot" },
    { name: "ArrowDown", key: "{ArrowDown}", item: "Broccoli" },
  ];

  for (const { name, key, item } of moves) {
    // https://github.com/ariakit/ariakit/issues/7612
    test(`${name} move made while the popup is positioning stays active`, async () => {
      const select = page.getByRole("combobox", { name: "Vegetable" });
      await select.click();

      // Positioning is held, so the popup hasn't taken its initial focus.
      const listbox = page.getByRole("listbox", { name: "Vegetable" });
      await expect.element(listbox).toHaveAttribute("data-placing");
      await expect
        .element(listbox.getByRole("option", { name: "Artichoke" }))
        .toHaveAttribute("data-active-item");
      await expect
        .element(select)
        .toHaveAttribute(
          "aria-activedescendant",
          listbox.getByRole("option", { name: "Artichoke" }).element().id,
        );

      await userEvent.keyboard(key);
      const target = listbox.getByRole("option", { name: item });
      await expect.element(target).toHaveAttribute("data-active-item");
      await expect
        .element(select)
        .toHaveAttribute("aria-activedescendant", target.element().id);

      await page
        .getByRole("button", { name: "Finish vegetable positioning" })
        .click();
      await expect.element(listbox).not.toHaveAttribute("data-placing");
      // Dialog queues auto-focus after placement, and there is no positive
      // state for the active item staying put once that microtask has run.
      await flushFrames();
      await expect.element(select).toHaveFocus();
      await expect.element(target).toHaveAttribute("data-active-item");
      await expect
        .element(select)
        .toHaveAttribute("aria-activedescendant", target.element().id);
    });

    // https://github.com/ariakit/ariakit/issues/7612
    test(`${name} move made while the real-focus popup is positioning keeps focus`, async () => {
      await page
        .getByRole("combobox", { name: "Real-focus vegetable" })
        .click();

      const listbox = page.getByRole("listbox", {
        name: "Real-focus vegetable",
      });
      await expect.element(listbox).toHaveAttribute("data-placing");

      await userEvent.keyboard(key);
      const target = listbox.getByRole("option", { name: item });
      await expect.element(target).toHaveFocus();

      await page
        .getByRole("button", {
          name: "Finish real-focus vegetable positioning",
        })
        .click();
      await expect.element(listbox).not.toHaveAttribute("data-placing");
      await expect.element(target).toHaveFocus();
      await expect.element(target).toHaveAttribute("data-active-item");
    });
  }

  // https://github.com/ariakit/ariakit/issues/7612
  test("move made before the popup repositions stays active", async () => {
    const select = page.getByRole("combobox", { name: "Vegetable" });
    await select.click();

    const listbox = page.getByRole("listbox", { name: "Vegetable" });
    await page
      .getByRole("button", { name: "Finish vegetable positioning" })
      .click();
    await expect.element(listbox).not.toHaveAttribute("data-placing");
    // Lets the initial auto-focus run before the move, so the move below
    // happens after the popup is placed. No state marks that microtask.
    await flushFrames();
    await expect
      .element(listbox.getByRole("option", { name: "Artichoke" }))
      .toHaveAttribute("data-active-item");
    await expect
      .element(select)
      .toHaveAttribute(
        "aria-activedescendant",
        listbox.getByRole("option", { name: "Artichoke" }).element().id,
      );

    await userEvent.keyboard("{ArrowDown}");
    const broccoli = listbox.getByRole("option", { name: "Broccoli" });
    await expect.element(broccoli).toHaveAttribute("data-active-item");
    await expect
      .element(select)
      .toHaveAttribute("aria-activedescendant", broccoli.element().id);

    await page
      .getByRole("button", { name: "Reposition vegetable popup" })
      .click();
    await expect.element(listbox).toHaveAttribute("data-placing");

    await page
      .getByRole("button", { name: "Finish vegetable positioning" })
      .click();
    await expect.element(listbox).not.toHaveAttribute("data-placing");
    // Dialog queues auto-focus after placement, and there is no positive state
    // for the active item staying put once that microtask has run.
    await flushFrames();
    await expect.element(select).toHaveFocus();
    await expect.element(broccoli).toHaveAttribute("data-active-item");
    await expect
      .element(select)
      .toHaveAttribute("aria-activedescendant", broccoli.element().id);
  });
});

// https://github.com/ariakit/ariakit/issues/7612
test("Managed vegetable move made while the popup is positioning wins over its autoFocus element", async () => {
  const select = page.getByRole("combobox", { name: "Managed vegetable" });
  await select.click();

  const listbox = page.getByRole("listbox", { name: "Managed vegetable" });
  await expect.element(listbox).toHaveAttribute("data-placing");

  await userEvent.keyboard("c");
  const carrot = listbox.getByRole("option", { name: "Carrot" });
  await expect.element(carrot).toHaveAttribute("data-active-item");
  await expect
    .element(select)
    .toHaveAttribute("aria-activedescendant", carrot.element().id);

  await page
    .getByRole("button", { name: "Finish managed vegetable positioning" })
    .click();
  await expect.element(listbox).not.toHaveAttribute("data-placing");
  // Dialog queues auto-focus after placement, and there is no positive state
  // for focus staying on the select once that microtask has run.
  await flushFrames();
  await expect.element(select).toHaveFocus();
  await expect.element(carrot).toHaveAttribute("data-active-item");
  await expect
    .element(select)
    .toHaveAttribute("aria-activedescendant", carrot.element().id);
});

// https://github.com/ariakit/ariakit/pull/7614#discussion_r4082271058
test("Store-prop vegetable move made while the popup is positioning stays active", async () => {
  const select = page.getByRole("combobox", { name: "Store-prop vegetable" });
  await select.click();

  const listbox = page.getByRole("listbox", { name: "Store-prop vegetable" });
  await expect.element(listbox).toHaveAttribute("data-placing");

  await userEvent.keyboard("c");
  const carrot = listbox.getByRole("option", { name: "Carrot" });
  await expect.element(carrot).toHaveAttribute("data-active-item");
  await expect
    .element(select)
    .toHaveAttribute("aria-activedescendant", carrot.element().id);

  await page
    .getByRole("button", { name: "Finish store-prop vegetable positioning" })
    .click();
  await expect.element(listbox).not.toHaveAttribute("data-placing");
  // Dialog queues auto-focus after placement, and there is no positive state
  // for the active item staying put once that microtask has run.
  await flushFrames();
  await expect.element(select).toHaveFocus();
  await expect.element(carrot).toHaveAttribute("data-active-item");
  await expect
    .element(select)
    .toHaveAttribute("aria-activedescendant", carrot.element().id);
});

// https://github.com/ariakit/ariakit/issues/7612
test("Unmounted vegetable move made while the popup is positioning stays active", async () => {
  const select = page.getByRole("combobox", { name: "Unmounted vegetable" });
  await select.click();

  // The popup mounts only once it opens, after the select has recorded the
  // moves made before it opened.
  const listbox = page.getByRole("listbox", { name: "Unmounted vegetable" });
  await expect.element(listbox).toHaveAttribute("data-placing");

  await userEvent.keyboard("c");
  const carrot = listbox.getByRole("option", { name: "Carrot" });
  await expect.element(carrot).toHaveAttribute("data-active-item");
  await expect
    .element(select)
    .toHaveAttribute("aria-activedescendant", carrot.element().id);

  await page
    .getByRole("button", { name: "Finish unmounted vegetable positioning" })
    .click();
  await expect.element(listbox).not.toHaveAttribute("data-placing");
  // Dialog queues auto-focus after placement, and there is no positive state
  // for the active item staying put once that microtask has run.
  await flushFrames();
  await expect.element(select).toHaveFocus();
  await expect.element(carrot).toHaveAttribute("data-active-item");
  await expect
    .element(select)
    .toHaveAttribute("aria-activedescendant", carrot.element().id);
});

// https://github.com/ariakit/ariakit/issues/7612
test("Dismissible vegetable move made while the popup is positioning keeps focus in the list", async () => {
  const select = page.getByRole("combobox", { name: "Dismissible vegetable" });
  await select.click();

  // The dismiss button comes before the list, so it's the popup's first
  // tabbable element.
  const dialog = page.getByRole("dialog", {
    name: "Dismissible vegetable options",
  });
  await expect.element(dialog).toHaveAttribute("data-placing");

  await userEvent.keyboard("c");
  const listbox = page.getByRole("listbox", {
    name: "Dismissible vegetable options",
  });
  const carrot = listbox.getByRole("option", { name: "Carrot" });
  await expect.element(carrot).toHaveAttribute("data-active-item");
  await expect
    .element(select)
    .toHaveAttribute("aria-activedescendant", carrot.element().id);

  await page
    .getByRole("button", { name: "Finish dismissible vegetable positioning" })
    .click();
  await expect.element(dialog).not.toHaveAttribute("data-placing");
  // Dialog queues auto-focus after placement, and there is no positive state
  // for focus staying in the list once that microtask has run.
  await flushFrames();
  await expect.element(select).toHaveFocus();
  await expect.element(carrot).toHaveAttribute("data-active-item");
  await expect
    .element(select)
    .toHaveAttribute("aria-activedescendant", carrot.element().id);

  await userEvent.keyboard("{ArrowDown}");
  await expect
    .element(listbox.getByRole("option", { name: "Garlic" }))
    .toHaveAttribute("data-active-item");
  await expect
    .element(select)
    .toHaveAttribute(
      "aria-activedescendant",
      listbox.getByRole("option", { name: "Garlic" }).element().id,
    );
});

// https://github.com/ariakit/ariakit/issues/7626
test("Multiple dismissible vegetable popup keeps focus in the list when its only selected item is unchecked while positioning", async () => {
  const select = page.getByRole("combobox", {
    name: "Multiple dismissible vegetable",
  });
  await select.click();

  const dialog = page.getByRole("dialog", {
    name: "Multiple dismissible vegetable options",
  });
  await expect.element(dialog).toHaveAttribute("data-placing");

  // Nothing is selected by the time the popup takes its initial focus.
  const listbox = page.getByRole("listbox", {
    name: "Multiple dismissible vegetable options",
  });
  const artichoke = listbox.getByRole("option", { name: "Artichoke" });
  await artichoke.click();
  await expect.element(artichoke).toHaveAttribute("aria-selected", "false");

  await page
    .getByRole("button", {
      name: "Finish multiple dismissible vegetable positioning",
    })
    .click();
  await expect.element(dialog).not.toHaveAttribute("data-placing");
  // Dialog queues auto-focus after placement, and there is no positive state
  // for focus staying out of the dismiss button once that microtask has run.
  await flushFrames();
  await expect.element(select).toHaveFocus();

  await userEvent.keyboard("{ArrowDown}");
  const broccoli = listbox.getByRole("option", { name: "Broccoli" });
  await expect.element(broccoli).toHaveAttribute("data-active-item");
  await expect
    .element(select)
    .toHaveAttribute("aria-activedescendant", broccoli.element().id);
});

// https://github.com/ariakit/ariakit/issues/7612
test("Virtual country move made while the popup is positioning scrolls to the moved item", async () => {
  const select = page.getByRole("combobox", { name: "Virtual country" });
  await select.click();

  const listbox = page.getByRole("listbox", { name: "Virtual country" });
  await expect.element(listbox).toHaveAttribute("data-placing");

  // Uganda is outside the rendered range until it becomes active.
  await userEvent.keyboard("u");
  const uganda = listbox.getByRole("option", { name: "Uganda" });
  await expect.element(uganda).toHaveAttribute("data-active-item");

  await page
    .getByRole("button", { name: "Finish virtual country positioning" })
    .click();
  await expect.element(listbox).not.toHaveAttribute("data-placing");
  await expect.element(uganda).toBeInViewport();
  // Dialog queues auto-focus after placement, and there is no positive state
  // for focus staying on the select once that microtask has run.
  await flushFrames();
  await expect.element(select).toHaveFocus();
  await expect.element(uganda).toHaveAttribute("data-active-item");
  await expect.element(uganda).toBeInViewport();
});

// https://github.com/ariakit/ariakit/issues/7612
test("Managed vegetable popup focuses its autoFocus element when the user doesn't move", async () => {
  const select = page.getByRole("combobox", { name: "Managed vegetable" });
  await select.click();

  const listbox = page.getByRole("listbox", { name: "Managed vegetable" });
  await expect.element(listbox).toHaveAttribute("data-placing");
  await expect.element(select).toHaveFocus();

  await page
    .getByRole("button", { name: "Finish managed vegetable positioning" })
    .click();
  await expect.element(listbox).not.toHaveAttribute("data-placing");
  await expect
    .element(listbox.getByRole("button", { name: "Manage vegetables" }))
    .toHaveFocus();
});

// https://github.com/ariakit/ariakit/issues/7612
test("Managed vegetable popup opened with ArrowDown focuses its autoFocus element", async () => {
  page.getByRole("combobox", { name: "Managed vegetable" }).element().focus();
  // The arrow key that opens the popup also counts as a move, which must not
  // pass for a move made in the open popup.
  await userEvent.keyboard("{ArrowDown}");

  const listbox = page.getByRole("listbox", { name: "Managed vegetable" });
  await expect.element(listbox).toHaveAttribute("data-placing");

  await page
    .getByRole("button", { name: "Finish managed vegetable positioning" })
    .click();
  await expect.element(listbox).not.toHaveAttribute("data-placing");
  await expect
    .element(listbox.getByRole("button", { name: "Manage vegetables" }))
    .toHaveFocus();
});

// https://github.com/ariakit/ariakit/issues/7626
test("Empty managed vegetable popup focuses its autoFocus element with nothing selected", async () => {
  const select = page.getByRole("combobox", {
    name: "Empty managed vegetable",
  });
  await select.click();

  const listbox = page.getByRole("listbox", {
    name: "Empty managed vegetable",
  });
  await expect.element(listbox).toHaveAttribute("data-placing");
  await expect.element(select).toHaveFocus();

  await page
    .getByRole("button", { name: "Finish empty managed vegetable positioning" })
    .click();
  await expect.element(listbox).not.toHaveAttribute("data-placing");
  await expect
    .element(listbox.getByRole("button", { name: "Manage empty vegetables" }))
    .toHaveFocus();
});

// https://github.com/ariakit/ariakit/issues/7612
test("Real-focus dismissible vegetable move made while the popup is positioning keeps focus in the list", async () => {
  await page
    .getByRole("combobox", { name: "Real-focus dismissible vegetable" })
    .click();

  // The dismiss button comes before the list, so it's the popup's first
  // tabbable element.
  const dialog = page.getByRole("dialog", {
    name: "Real-focus dismissible vegetable options",
  });
  await expect.element(dialog).toHaveAttribute("data-placing");

  await userEvent.keyboard("c");
  const listbox = page.getByRole("listbox", {
    name: "Real-focus dismissible vegetable options",
  });
  const carrot = listbox.getByRole("option", { name: "Carrot" });
  await expect.element(carrot).toHaveAttribute("data-active-item");

  await page
    .getByRole("button", {
      name: "Finish real-focus dismissible vegetable positioning",
    })
    .click();
  await expect.element(dialog).not.toHaveAttribute("data-placing");
  await expect.element(carrot).toHaveFocus();
  await expect.element(carrot).toHaveAttribute("data-active-item");

  await userEvent.keyboard("{ArrowDown}");
  const garlic = listbox.getByRole("option", { name: "Garlic" });
  await expect.element(garlic).toHaveFocus();
  await expect.element(garlic).toHaveAttribute("data-active-item");
});

for (const label of ["No-autofocus status", "Real-focus status"]) {
  // https://github.com/ariakit/ariakit/pull/6832
  test(`${label} moves from the focused select`, async () => {
    const select = page.getByRole("combobox", { name: label });
    await select.click();
    await expect.element(select).toHaveFocus();

    const listbox = page.getByRole("listbox", { name: `${label} options` });
    await expect
      .element(listbox.getByRole("option", { name: "Draft" }))
      .toHaveAttribute("data-active-item");

    await userEvent.keyboard("{ArrowDown}");
    await expect
      .element(listbox.getByRole("option", { name: "Published" }))
      .toHaveAttribute("data-active-item");

    await userEvent.keyboard("{ArrowUp}");
    await expect
      .element(listbox.getByRole("option", { name: "Draft" }))
      .toHaveAttribute("data-active-item");
  });
}
