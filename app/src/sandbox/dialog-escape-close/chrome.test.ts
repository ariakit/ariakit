import { version } from "react";
import { expect, test } from "vitest";
import { page, userEvent } from "vitest/browser";
import type { Locator } from "vitest/browser";
import {
  expectActiveDescendant,
  flushFrames,
} from "#app/test-utils/browser.ts";
import { hoverOver } from "#app/test-utils/browser/ariakit-ui.ts";

async function pressEscapeOnce(label: string) {
  const closeRequests = page.getByText(
    new RegExp(`^${label} close requests: `),
  );
  await expect
    .element(closeRequests)
    .toMatchTextContent(`${label} close requests: 0`);
  await userEvent.keyboard("{Escape}");
  await expect
    .element(closeRequests)
    .toMatchTextContent(`${label} close requests: 1`);
}

async function expectNoOtherClose(label: string) {
  // The first request is observable before this, but no state tracks another
  // one that comes some frames after Escape, so this waits for more than the
  // two frames that the second request took.
  await flushFrames(4);
  await expect
    .element(page.getByText(new RegExp(`^${label} close requests: `)))
    .toMatchTextContent(`${label} close requests: 1`);
}

// `toHaveFocus` reads the document, which reports only the shadow host as the
// focused element.
async function expectTreeFocus(locator: Locator) {
  await expect.poll(() => locator.element().matches(":focus")).toBe(true);
}

// https://github.com/ariakit/ariakit/issues/7622
test("Escape requests one close in Menu", async () => {
  const menu = page.getByRole("menu", { name: "Actions" });

  await page.getByRole("button", { name: "Actions" }).click();
  await expect.element(menu).toBeVisible();
  await pressEscapeOnce("Actions");
  await expect.element(menu).toBeVisible();
});

// https://github.com/ariakit/ariakit/issues/7622
test("Escape requests one close in Hovercard", async () => {
  const dialog = page.getByRole("dialog", { name: "Ariakit profile" });

  await page.getByRole("link", { name: "@ariakit" }).hover();
  await expect.element(dialog).toBeVisible();
  await pressEscapeOnce("Profile");
  await expect.element(dialog).toBeVisible();
});

// https://github.com/ariakit/ariakit/issues/7622
test("Escape requests one close in Tooltip", async () => {
  const tooltip = page.getByRole("tooltip", { name: "Make the text bold" });

  page.getByRole("button", { name: "Bold" }).element().focus();
  await expect.element(tooltip).toBeVisible();
  await pressEscapeOnce("Bold");
  await expect.element(tooltip).toBeVisible();
});

// https://github.com/ariakit/ariakit/issues/7623
test("Escape requests one close in ComboboxSelect", async () => {
  await page.getByRole("combobox", { name: "Fruit" }).click();
  await userEvent.keyboard("{ArrowDown}");
  await expect
    .element(page.getByRole("option", { name: "Banana" }))
    .toHaveAttribute("data-active-item");
  await pressEscapeOnce("Fruit");
  await expect
    .element(page.getByRole("listbox", { name: "Fruit" }))
    .toBeVisible();
});

// https://github.com/ariakit/ariakit/issues/7623
test("Escape requests one close in Select", async () => {
  await page.getByRole("combobox", { name: "Dessert" }).click();
  await userEvent.keyboard("{ArrowDown}");
  await expect
    .element(page.getByRole("option", { name: "Banana" }))
    .toHaveAttribute("data-active-item");
  await pressEscapeOnce("Dessert");
  await expect
    .element(page.getByRole("listbox", { name: "Dessert" }))
    .toBeVisible();
});

// https://github.com/ariakit/ariakit/issues/7623
test("Escape requests one close in Combobox with an active item", async () => {
  page.getByRole("combobox", { name: "Snack" }).element().focus();
  await userEvent.keyboard("{ArrowDown}");
  await userEvent.keyboard("{ArrowDown}");
  await expect
    .element(page.getByRole("option", { name: "Apple" }))
    .toHaveAttribute("data-active-item");
  await pressEscapeOnce("Snack");
  await expect
    .element(page.getByRole("listbox", { name: "Snack" }))
    .toBeVisible();
});

// https://github.com/ariakit/ariakit/issues/7623
test("Escape requests one close in ComboboxSelect with ComboboxInput", async () => {
  await page.getByRole("combobox", { name: "Smoothie" }).click();
  await expect
    .element(page.getByRole("combobox", { name: "Search fruits" }))
    .toHaveFocus();
  await userEvent.keyboard("{ArrowDown}");
  await expect
    .element(page.getByRole("option", { name: "Banana" }))
    .toHaveAttribute("data-active-item");
  await pressEscapeOnce("Smoothie");
  await expect.element(page.getByRole("listbox")).toBeVisible();
});

// https://github.com/ariakit/ariakit/issues/7622
// https://github.com/ariakit/ariakit/issues/7623
test("Escape requests one close in Menu with Combobox", async () => {
  await page.getByRole("button", { name: "Add block" }).click();
  await expect
    .element(page.getByRole("combobox", { name: "Search blocks" }))
    .toHaveFocus();
  await userEvent.keyboard("{ArrowDown}");
  await expect
    .element(page.getByRole("option", { name: "Paragraph" }))
    .toHaveAttribute("data-active-item");
  await pressEscapeOnce("Add block");
  // A menu with a combobox has the dialog role.
  await expect
    .element(page.getByRole("dialog", { name: "Add block" }))
    .toBeVisible();
});

// https://github.com/ariakit/ariakit/issues/8991
test("Escape requests one close in Menu when setOpen keeps it open", async () => {
  const menu = page.getByRole("menu", { name: "Vegetables" });
  const search = page.getByRole("textbox", { name: "Search vegetables" });

  await page.getByRole("button", { name: "Vegetables" }).click();
  await search.click();
  await userEvent.keyboard("on");
  await expect.element(search).toHaveValue("on");
  await pressEscapeOnce("Vegetables");
  await expect.element(search).toHaveValue("");
  await expectNoOtherClose("Vegetables");
  await expect.element(menu).toHaveAttribute("data-open");
  // The store is briefly closed before setOpen refuses the close. After that,
  // React 18 gives the menu its initial focus again.
  // https://github.com/ariakit/ariakit/issues/5695
  if (!version.startsWith("18.")) {
    await expect.element(search).toHaveFocus();
  }
  await userEvent.keyboard("{Escape}");
  await expect.element(menu).not.toBeInTheDocument();
  await expect
    .element(page.getByText("Vegetables close requests: 2"))
    .toBeVisible();
  await expect
    .element(page.getByRole("button", { name: "Vegetables" }))
    .toHaveFocus();
});

// https://github.com/ariakit/ariakit/issues/8991
test("Escape requests one close in Hovercard when setOpen keeps it open", async () => {
  const dialog = page.getByRole("dialog", { name: "Team members" });
  const search = page.getByRole("textbox", { name: "Search team" });

  await hoverOver(page.getByRole("link", { name: "Team" }));
  await search.click();
  await userEvent.keyboard("an");
  await expect.element(search).toHaveValue("an");
  await pressEscapeOnce("Team");
  await expect.element(search).toHaveValue("");
  await expectNoOtherClose("Team");
  await expect.element(dialog).toHaveAttribute("data-open");
  await expect.element(search).toHaveFocus();
  await userEvent.keyboard("{Escape}");
  await expect.element(dialog).not.toBeInTheDocument();
  await expect.element(page.getByText("Team close requests: 2")).toBeVisible();
  await expect.element(page.getByRole("link", { name: "Team" })).toHaveFocus();
});

// https://github.com/ariakit/ariakit/issues/8991
test("Escape requests one close in Hovercard with its own open prop when onClose keeps it open", async () => {
  const button = page.getByRole("button", { name: "Fruits" });
  const dialog = page.getByRole("dialog", { name: "All fruits" });
  const search = page.getByRole("textbox", { name: "Search fruits" });

  await button.click();
  await search.click();
  await userEvent.keyboard("an");
  await expect.element(search).toHaveValue("an");
  await pressEscapeOnce("Fruits");
  await expect.element(search).toHaveValue("");
  await expectNoOtherClose("Fruits");
  await expect.element(dialog).toHaveAttribute("data-open");
  await expect.element(search).toHaveFocus();
  await userEvent.keyboard("{Escape}");
  await expect.element(dialog).not.toBeInTheDocument();
  await expect.element(button).toHaveFocus();
});

// https://github.com/ariakit/ariakit/issues/8991
test("a Menu in a Hovercard doesn't lose focus when its item closes both and setOpen keeps the Hovercard open", async () => {
  const button = page.getByRole("button", { name: "Herbs" });
  const dialog = page.getByRole("dialog", { name: "All herbs" });
  const search = page.getByRole("textbox", { name: "Search herbs" });
  const item = page.getByRole("menuitem", { name: "Close herbs" });

  await button.click();
  await search.click();
  await userEvent.keyboard("an");
  await page.getByRole("button", { name: "Herb actions" }).click();
  await userEvent.keyboard("{ArrowDown}");
  await expect.element(item).toHaveFocus();
  await userEvent.keyboard("{Enter}");
  await expect.element(item).not.toBeInTheDocument();
  await expect.element(search).toHaveValue("");
  await expectNoOtherClose("Herbs");
  await expect.element(dialog).toHaveAttribute("data-open");
  await expect.element(button).toHaveFocus();
});

// https://github.com/ariakit/ariakit/issues/8991
test("unmountOnHide Hovercard returns focus when setOpen closes it in a transition", async () => {
  const button = page.getByRole("button", { name: "Notes", exact: true });
  const copyButton = page.getByRole("button", { name: "Copy notes" });

  button.element().focus();
  await userEvent.keyboard("{Enter}");
  await expect.element(copyButton).toBeVisible();
  copyButton.element().focus();
  await userEvent.keyboard("{Escape}");
  await expectStaysClosed(page.getByRole("dialog", { name: "Release notes" }));
  await expect.element(button).toHaveFocus();
});

// https://github.com/ariakit/ariakit/issues/8991
test("Escape keeps the focus of an unmountOnHide Hovercard when setOpen keeps it open", async () => {
  const button = page.getByRole("button", { name: "Terms" });
  const dialog = page.getByRole("dialog", { name: "Accept the terms" });
  const initials = page.getByRole("textbox", { name: "Initials" });

  // After a click on the button, the hovercard doesn't always unmount when
  // Escape closes the store for a moment, so the keyboard opens it.
  button.element().focus();
  await userEvent.keyboard("{Enter}");
  await expect.element(initials).toHaveFocus();
  await userEvent.keyboard("{Escape}");
  await expect.element(page.getByText("Add your initials first")).toBeVisible();
  // No state shows that focus and another close request could still move or
  // close the hovercard in the two frames after Escape.
  await flushFrames(4);
  await expect.element(dialog).toHaveAttribute("data-open");
  await expect.element(initials).toHaveFocus();
  await userEvent.keyboard("AB");
  await expect.element(initials).toHaveValue("AB");
  await userEvent.keyboard("{Escape}");
  await expect.element(dialog).not.toBeInTheDocument();
  await expect.element(button).toHaveFocus();
});

// https://github.com/ariakit/ariakit/issues/8991
test("Hovercard in a shadow root returns focus when it closes after setOpen kept it open", async () => {
  const button = page.getByRole("button", { name: "Spices" });
  const dialog = page.getByRole("dialog", { name: "All Spices" });
  const search = page.getByRole("textbox", { name: "Search Spices" });

  await button.click();
  await search.click();
  await userEvent.keyboard("an");
  await pressEscapeOnce("Spices");
  await expect.element(search).toHaveValue("");
  await expectNoOtherClose("Spices");
  await expect.element(dialog).toHaveAttribute("data-open");
  await expectTreeFocus(search);
  await userEvent.keyboard("{Escape}");
  await expect.element(dialog).not.toBeInTheDocument();
  await expectTreeFocus(button);
});

// https://github.com/ariakit/ariakit/issues/8991
test("Hovercard in a shadow root returns focus that it got when it mounted", async () => {
  const button = page.getByRole("button", { name: "Sauces" });
  const dialog = page.getByRole("dialog", { name: "All Sauces" });

  await button.click();
  await expectTreeFocus(page.getByRole("textbox", { name: "Search Sauces" }));
  await userEvent.keyboard("{Escape}");
  await expect.element(dialog).not.toBeInTheDocument();
  await expectTreeFocus(button);
});

// https://github.com/ariakit/ariakit/issues/8991
test("Menu that opens again right after Escape stays open", async () => {
  const button = page.getByRole("button", { name: "Sort" });
  const menu = page.getByRole("menu", { name: "Sort" });

  await button.click();
  await expect.element(menu).toBeVisible();
  const menuButton = button.element() as HTMLElement;
  // A key press or a click from the test runner can take longer than a frame to
  // reach the page, so this clicks on the button in the frame after Escape.
  document.addEventListener(
    "keydown",
    () => requestAnimationFrame(() => menuButton.click()),
    { capture: true, once: true },
  );
  await userEvent.keyboard("{Escape}");
  // The menu has the same state before Escape and after it opens again, and no
  // state tracks a later hide, so this waits for more frames than the two that
  // the hide took.
  await flushFrames(4);
  await expect.element(menu).toHaveAttribute("data-open");
});

// https://github.com/ariakit/ariakit/issues/8991
test("controlled Menu with a tooltip on its button stays open when the app opens it again after Escape", async () => {
  const menu = page.getByRole("menu", { name: "View" });

  await page.getByRole("button", { name: "View" }).click();
  await expect.element(menu).toBeVisible();
  await pressEscapeOnce("View");
  await expectNoOtherClose("View");
  await expect.element(menu).toHaveAttribute("data-open");
});

// https://github.com/ariakit/ariakit/issues/8991
test.each(["Zoom", "Window"])(
  "controlled Menu of the menubar item %s stays open when the app opens it again after Escape",
  async (name) => {
    const menu = page.getByRole("menu", { name });

    await page.getByRole("menuitem", { name }).click();
    await expect.element(menu).toBeVisible();
    await pressEscapeOnce(name);
    await expectNoOtherClose(name);
    await expect.element(menu).toHaveAttribute("data-open");
  },
);

// https://github.com/ariakit/ariakit/issues/8991
test("Dialog that opens when Escape closes the Menu stays open", async () => {
  const button = page.getByRole("button", { name: "Reply" });
  const dialog = page.getByRole("dialog", { name: "Discard the reply?" });
  const dismiss = page.getByRole("button", { name: "Discard" });

  await button.click();
  await expect.element(page.getByRole("menu", { name: "Reply" })).toBeVisible();
  await userEvent.keyboard("{Escape}");
  await expect.element(dismiss).toHaveFocus();
  // The focus that returns to the menu button could close the dialog, and no
  // state tracks a later hide.
  await flushFrames(4);
  await expect.element(dialog).toHaveAttribute("data-open");
  await userEvent.keyboard("{Escape}");
  await expect.element(dialog).not.toBeInTheDocument();
  await expect.element(button).toHaveFocus();
});

// https://github.com/ariakit/ariakit/issues/8991
test("Dialog that a Menu item opens stays open when the app removes the Menu", async () => {
  const input = page.getByRole("textbox", { name: "File name" });

  await page.getByRole("button", { name: "File", exact: true }).click();
  await page.getByRole("menuitem", { name: "Rename" }).click();
  await expect.element(input).toBeVisible();
  // Focus that returns to the menu button on a later frame would close the
  // dialog, and no state tracks it.
  await flushFrames(4);
  await expect
    .element(page.getByRole("dialog", { name: "Rename the file" }))
    .toHaveAttribute("data-open");
  await expect.element(input).toHaveFocus();
});

async function expectStaysClosed(popup: Locator) {
  await expect.element(popup).not.toBeInTheDocument();
  // The anchor becomes focus-visible on the frame after it gets focus, and no
  // state tracks a popup that opens again on a later frame.
  await flushFrames(4);
  await expect.element(popup).not.toBeInTheDocument();
}

// https://github.com/ariakit/ariakit/issues/8991
test.each(["Ana", "Bruno", "Dora", "Elisa", "Gina"])(
  "Escape closes the Hovercard that its anchor %s shows on focus",
  async (name) => {
    const anchor = page.getByRole("button", { name, exact: true });
    const dialog = page.getByRole("dialog", { name: `About ${name}` });
    const followButton = page.getByRole("button", { name: `Follow ${name}` });

    const anchorElement = anchor.element() as HTMLElement;
    anchorElement.focus();
    await expect.element(dialog).toBeVisible();
    await userEvent.keyboard("{Tab}");
    await expect.element(followButton).toHaveFocus();
    await userEvent.keyboard("{Escape}");
    await expect.element(anchor).toHaveFocus();
    await expectStaysClosed(dialog);
    await expect.element(anchor).toHaveAttribute("data-focus-visible");
    // Only the focus that returns keeps the hovercard closed.
    anchorElement.blur();
    anchorElement.focus();
    await expect.element(dialog).toBeVisible();
  },
);

// https://github.com/ariakit/ariakit/issues/8991
test.each(["Project", "Invoice"])(
  "Escape closes the Hovercard %s that its finalFocus element shows on focus-visible",
  async (title) => {
    const dialog = page.getByRole("dialog", { name: `About ${title}` });
    const followButton = page.getByRole("button", { name: `Follow ${title}` });

    await hoverOver(page.getByRole("link", { name: title }));
    await followButton.click();
    await expect.element(followButton).toHaveFocus();
    await userEvent.keyboard("{Escape}");
    await expect
      .element(page.getByRole("button", { name: `Show ${title}` }))
      .toHaveFocus();
    await expectStaysClosed(dialog);
  },
);

// https://github.com/ariakit/ariakit/issues/8991
test("Escape doesn't open and close a Hovercard that takes focus again and again", async () => {
  const button = page.getByRole("button", { name: "Budget", exact: true });
  const downloadButton = page.getByRole("button", { name: "Download budget" });
  const requests = page.getByText("Budget close requests: 1", { exact: true });

  button.element().focus();
  await expect.element(downloadButton).toHaveFocus();
  await userEvent.keyboard("{Escape}");
  await expect.element(requests).toBeVisible();
  // Focus that returns to the button opens the hovercard again. No state tracks
  // another close, which could come two frames later and repeat after that.
  await flushFrames(12);
  await expect.element(requests).toBeVisible();
  await expect.element(downloadButton).toHaveFocus();
});

// https://github.com/ariakit/ariakit/issues/8991
test("Escape doesn't open and close a Hovercard that takes focus later again and again", async () => {
  const anchor = page.getByRole("button", { name: "Trip", exact: true });
  const input = page.getByRole("textbox", { name: "Destination" });

  (anchor.element() as HTMLElement).focus();
  await expect.element(input).toHaveFocus();
  await userEvent.keyboard("{Escape}");
  // No state tells that no other request follows. Opening and closing again
  // takes two changes of 50ms, so a loop would request more than three closes.
  await flushFrames(48);
  await expect
    .element(page.getByText(/^Trip close requests: [1-3]$/))
    .toBeVisible();
});

// https://github.com/ariakit/ariakit/issues/8991
test("Enter opens the Hovercard again right after its dismiss button closes it", async () => {
  const anchor = page.getByRole("button", { name: "Guests", exact: true });
  const dialog = page.getByRole("dialog", { name: "About the guests" });
  const dismiss = page.getByRole("button", { name: "Close guests" });

  (anchor.element() as HTMLElement).focus();
  await userEvent.keyboard("{Enter}");
  await expect.element(dialog).toHaveAttribute("data-open");
  (dismiss.element() as HTMLElement).focus();
  await userEvent.keyboard("{Enter}");
  await userEvent.keyboard("{Enter}");
  // No state tracks a later hide.
  await flushFrames(8);
  await expect.element(dialog).toHaveAttribute("data-open");
});

// https://github.com/ariakit/ariakit/issues/8991
test.each([
  { key: "Tab", from: "Edit row", to: "Delete row", title: "About the row" },
  {
    key: "ArrowRight",
    from: "Align left",
    to: "Align right",
    title: "About the alignment",
  },
])(
  "Hovercard stays open when $key moves focus inside the anchor that shows it on focus",
  async ({ key, from, to, title }) => {
    const button = page.getByRole("button", { name: from });
    const dialog = page.getByRole("dialog", { name: title });

    (button.element() as HTMLElement).focus();
    await expect.element(dialog).toHaveAttribute("data-open");
    await userEvent.keyboard(`{${key}}`);
    await expect.element(page.getByRole("button", { name: to })).toHaveFocus();
    // The hovercard has the same state before and after the focus moves, and no
    // state tracks a later hide.
    await flushFrames(4);
    await expect.element(dialog).toHaveAttribute("data-open");
  },
);

// https://github.com/ariakit/ariakit/issues/8991
test("Escape closes the Hovercard when it makes the focused anchor focus-visible", async () => {
  const anchor = page.getByRole("button", { name: "Bruno", exact: true });
  const dialog = page.getByRole("dialog", { name: "About Bruno" });

  await hoverOver(anchor);
  await expect.element(dialog).toBeVisible();
  await anchor.click();
  await expect.element(anchor).toHaveFocus();
  await expect.element(anchor).not.toHaveAttribute("data-focus-visible");
  await expect.element(dialog).toBeVisible();
  await userEvent.keyboard("{Escape}");
  await expect.element(anchor).toHaveAttribute("data-focus-visible");
  await expectStaysClosed(dialog);
});

// Composite focuses the item with virtual focus for a moment and dispatches a
// copy of the key press on it.
// https://github.com/ariakit/ariakit/issues/8991
test("Escape closes the Hovercard when it makes the anchor with virtual focus focus-visible", async () => {
  const anchor = page.getByRole("button", { name: "Carla", exact: true });
  const dialog = page.getByRole("dialog", { name: "About Carla" });

  await hoverOver(anchor);
  await expect.element(dialog).toBeVisible();
  await anchor.click();
  await expectActiveDescendant(anchor);
  await expect.element(anchor).not.toHaveAttribute("data-focus-visible");
  await expect.element(dialog).toBeVisible();
  await userEvent.keyboard("{Escape}");
  await expect.element(anchor).toHaveAttribute("data-focus-visible");
  await expectStaysClosed(dialog);
});

// Focus returns to the toolbar, which then focuses the item for a moment.
// https://github.com/ariakit/ariakit/issues/8991
test("Escape in the Hovercard closes it when its anchor has virtual focus", async () => {
  const anchor = page.getByRole("button", { name: "Carla", exact: true });
  const dialog = page.getByRole("dialog", { name: "About Carla" });
  const followButton = page.getByRole("button", { name: "Follow Carla" });

  const toolbar = page.getByRole("toolbar", { name: "People" });
  (toolbar.element() as HTMLElement).focus();
  await expect.element(dialog).toBeVisible();
  await userEvent.keyboard("{Tab}");
  await expect.element(followButton).toHaveFocus();
  await userEvent.keyboard("{Escape}");
  await expectActiveDescendant(anchor);
  await expectStaysClosed(dialog);
});

// https://github.com/ariakit/ariakit/issues/8991
test("Escape on the anchor keeps the Hovercard open when setOpen keeps it open", async () => {
  const anchor = page.getByRole("button", { name: "Fabio", exact: true });
  const dialog = page.getByRole("dialog", { name: "About Fabio" });

  await hoverOver(anchor);
  await expect.element(dialog).toBeVisible();
  await anchor.click();
  await expect.element(anchor).toHaveFocus();
  await userEvent.keyboard("{Escape}");
  await expect.element(anchor).toHaveAttribute("data-focus-visible");
  // No state tracks a later hide.
  await flushFrames(4);
  await expect.element(dialog).toHaveAttribute("data-open");
  await userEvent.keyboard("{Escape}");
  await expectStaysClosed(dialog);
});

// https://github.com/ariakit/ariakit/issues/8991
test("Escape closes the Menu that its button shows on focus-visible", async () => {
  const button = page.getByRole("button", { name: "Insert" });
  const menu = page.getByRole("menu", { name: "Insert" });

  (button.element() as HTMLElement).focus();
  await expect.element(menu).toBeVisible();
  await userEvent.keyboard("{ArrowDown}");
  await expect
    .element(page.getByRole("menuitem", { name: "Table" }))
    .toHaveFocus();
  await userEvent.keyboard("{Escape}");
  await expect.element(button).toHaveFocus();
  await expectStaysClosed(menu);
});

// https://github.com/ariakit/ariakit/issues/8991
test("Escape keeps the focus that the app moves when the Menu closes", async () => {
  const menu = page.getByRole("menu", { name: "Step" });
  const nextButton = page.getByRole("button", { name: "Next step" });

  await page.getByRole("button", { name: "Step", exact: true }).click();
  await expect.element(menu).toBeVisible();
  await userEvent.keyboard("{Escape}");
  await expectStaysClosed(menu);
  await expect.element(nextButton).toHaveFocus();
});

// A point in the corner of a backdrop. The controls and the popups that stay
// above a backdrop can cover its center, but not this corner.
const backdropCorner = { x: 8, y: 8 };

async function expectFocusKept(label: string) {
  // Chrome removes focus from an element that becomes disabled when it updates
  // the rendering, after the animation frame callbacks of that frame. The focus
  // must stay the same, so the assertion waits for the next frame.
  await flushFrames(2);
  await expect
    .element(page.getByRole("textbox", { name: label }))
    .toHaveFocus();
}

// https://github.com/ariakit/ariakit/issues/7632
test("Escape closes only the Combobox popover in a Dialog", async () => {
  const button = page.getByRole("button", { name: "Open order" });
  const dialog = page.getByRole("dialog", { name: "Order" });
  const combobox = page.getByRole("combobox", { name: "Topping" });
  const listbox = page.getByRole("listbox", { name: "Topping" });

  await button.click();
  await expect.element(dialog).toBeVisible();
  combobox.element().focus();
  await userEvent.keyboard("{ArrowDown}");
  await expect.element(listbox).toBeVisible();
  await expect
    .element(page.getByRole("option", { name: "Apple" }))
    .not.toHaveAttribute("data-active-item");
  await userEvent.keyboard("{Escape}");
  await expect.element(listbox).not.toBeInTheDocument();
  await expect.element(dialog).toBeVisible();
  await expect.element(combobox).toHaveFocus();
  // The dialog is the topmost popup again, so the next Escape closes it.
  await userEvent.keyboard("{Escape}");
  await expect.element(dialog).not.toBeInTheDocument();
  await expect.element(button).toHaveFocus();
});

// https://github.com/ariakit/ariakit/issues/7632
test("Escape closes only the Combobox popover with an active item in a Dialog", async () => {
  const button = page.getByRole("button", { name: "Open order" });
  const dialog = page.getByRole("dialog", { name: "Order" });
  const combobox = page.getByRole("combobox", { name: "Topping" });

  await button.click();
  await expect.element(dialog).toBeVisible();
  combobox.element().focus();
  await userEvent.keyboard("{ArrowDown}");
  await userEvent.keyboard("{ArrowDown}");
  await expect
    .element(page.getByRole("option", { name: "Apple" }))
    .toHaveAttribute("data-active-item");
  await userEvent.keyboard("{Escape}");
  await expect
    .element(page.getByRole("listbox", { name: "Topping" }))
    .not.toBeInTheDocument();
  await expect.element(dialog).toBeVisible();
  await expect.element(combobox).toHaveFocus();
  // The dialog is the topmost popup again, so the next Escape closes it.
  await userEvent.keyboard("{Escape}");
  await expect.element(dialog).not.toBeInTheDocument();
  await expect.element(button).toHaveFocus();
});

// https://github.com/ariakit/ariakit/issues/7632
test("Escape closes only the ComboboxSelect popover in a Dialog", async () => {
  const button = page.getByRole("button", { name: "Open order" });
  const dialog = page.getByRole("dialog", { name: "Order" });
  const combobox = page.getByRole("combobox", { name: "Side" });

  await button.click();
  await expect.element(dialog).toBeVisible();
  await combobox.click();
  await userEvent.keyboard("{ArrowDown}");
  await expect
    .element(page.getByRole("option", { name: "Banana" }))
    .toHaveAttribute("data-active-item");
  await userEvent.keyboard("{Escape}");
  await expect
    .element(page.getByRole("listbox", { name: "Side" }))
    .not.toBeInTheDocument();
  await expect.element(dialog).toBeVisible();
  await expect.element(combobox).toHaveFocus();
  // The dialog is the topmost popup again, so the next Escape closes it.
  await userEvent.keyboard("{Escape}");
  await expect.element(dialog).not.toBeInTheDocument();
  await expect.element(button).toHaveFocus();
});

// https://github.com/ariakit/ariakit/issues/7647
test("Escape closes the Combobox popover before a Dialog outside its tree", async () => {
  const dialog = page.getByRole("dialog", { name: "Notice" });
  const combobox = page.getByRole("combobox", { name: "Drink" });
  const listbox = page.getByRole("listbox", { name: "Drink" });

  await page.getByRole("button", { name: "Open notice" }).click();
  await expect.element(dialog).toBeVisible();
  combobox.element().focus();
  await userEvent.keyboard("{ArrowDown}");
  await expect.element(listbox).toBeVisible();
  await expect
    .element(page.getByRole("option", { name: "Apple" }))
    .not.toHaveAttribute("data-active-item");
  await userEvent.keyboard("{Escape}");
  await expect.element(listbox).not.toBeInTheDocument();
  await expect.element(dialog).toBeVisible();
  await expect.element(combobox).toHaveFocus();
  // The dialog is the topmost popup again, so the next Escape closes it.
  await userEvent.keyboard("{Escape}");
  await expect.element(dialog).not.toBeInTheDocument();
});

// https://github.com/ariakit/ariakit/issues/7647
test("Escape closes the Combobox popover with an active item before a Dialog outside its tree", async () => {
  const dialog = page.getByRole("dialog", { name: "Notice" });
  const combobox = page.getByRole("combobox", { name: "Drink" });

  await page.getByRole("button", { name: "Open notice" }).click();
  await expect.element(dialog).toBeVisible();
  combobox.element().focus();
  await userEvent.keyboard("{ArrowDown}");
  await userEvent.keyboard("{ArrowDown}");
  await expect
    .element(page.getByRole("option", { name: "Apple" }))
    .toHaveAttribute("data-active-item");
  await userEvent.keyboard("{Escape}");
  await expect
    .element(page.getByRole("listbox", { name: "Drink" }))
    .not.toBeInTheDocument();
  await expect.element(dialog).toBeVisible();
  await expect.element(combobox).toHaveFocus();
  // The dialog is the topmost popup again, so the next Escape closes it.
  await userEvent.keyboard("{Escape}");
  await expect.element(dialog).not.toBeInTheDocument();
});

// https://github.com/ariakit/ariakit/issues/7647
test("Escape closes the Combobox popover before the Tooltip of its input", async () => {
  const combobox = page.getByRole("combobox", { name: "Garnish" });
  const tooltip = page.getByRole("tooltip", { name: "Search garnishes" });
  const listbox = page.getByRole("listbox", { name: "Garnish" });

  combobox.element().focus();
  await expect.element(tooltip).toBeVisible();
  await userEvent.keyboard("{ArrowDown}");
  await expect.element(listbox).toBeVisible();
  await userEvent.keyboard("{Escape}");
  await expect.element(listbox).not.toBeInTheDocument();
  await expect.element(tooltip).toBeVisible();
  await expect.element(combobox).toHaveFocus();
  // The tooltip is the topmost popup again, so the next Escape closes it.
  await userEvent.keyboard("{Escape}");
  await expect.element(tooltip).not.toBeInTheDocument();
});

// https://github.com/ariakit/ariakit/issues/7647
test("Escape closes the Tooltip that opened after the Combobox popover of its anchor", async () => {
  const tooltip = page.getByRole("tooltip", { name: "Search garnishes" });
  const listbox = page.getByRole("listbox", { name: "Garnish" });

  const combobox = page.getByRole("combobox", { name: "Garnish" });
  // Ariakit resets hover intent on scroll, so the input must be in view before
  // the pointer moves over it.
  combobox.element().scrollIntoView({ block: "nearest", inline: "nearest" });
  combobox.element().focus();
  await expect.element(tooltip).toBeVisible();
  // The tooltip is the only open popup, so Escape closes it.
  await userEvent.keyboard("{Escape}");
  await expect.element(tooltip).not.toBeInTheDocument();
  await userEvent.keyboard("{ArrowDown}");
  await expect.element(listbox).toBeVisible();
  // The listbox is open, so the tooltip opens last this time.
  await combobox.hover();
  await expect.element(tooltip).toBeVisible();
  await userEvent.keyboard("{Escape}");
  await expect.element(tooltip).not.toBeInTheDocument();
  await expect.element(listbox).toBeVisible();
  await expect
    .element(page.getByRole("combobox", { name: "Garnish" }))
    .toHaveFocus();
  // The listbox is the topmost popup again, so the next Escape closes it.
  await userEvent.keyboard("{Escape}");
  await expect.element(listbox).not.toBeInTheDocument();
});

// https://github.com/ariakit/ariakit/issues/7647
test("Escape closes only the Popover that opened together with the Dialog around it", async () => {
  const welcomeDialog = page.getByRole("dialog", { name: "Welcome" });
  const tipsDialog = page.getByRole("dialog", { name: "Tips" });

  await page.getByRole("button", { name: "Open welcome" }).click();
  await expect.element(welcomeDialog).toBeVisible();
  await expect.element(tipsDialog).toBeVisible();
  // The popover doesn't take focus, so the key press starts in the dialog.
  await expect
    .element(page.getByRole("button", { name: "Tips" }))
    .toHaveFocus();
  await userEvent.keyboard("{Escape}");
  await expect.element(tipsDialog).not.toBeInTheDocument();
  await expect.element(welcomeDialog).toBeVisible();
  // The dialog is the topmost popup again, so the next Escape closes it.
  await userEvent.keyboard("{Escape}");
  await expect.element(welcomeDialog).not.toBeInTheDocument();
});

// https://github.com/ariakit/ariakit/issues/7722
test("Escape closes the Combobox popover before a Dialog outside its tree after the popover element changes", async () => {
  const dialog = page.getByRole("dialog", { name: "Reminder" });
  const combobox = page.getByRole("combobox", { name: "Sauce" });
  const listbox = page.getByRole("listbox", { name: "Sauce" });

  await page.getByRole("button", { name: "Open reminder" }).click();
  await expect.element(dialog).toBeVisible();
  combobox.element().focus();
  await userEvent.keyboard("{ArrowDown}");
  await expect.element(listbox).toBeVisible();
  // No item matches, so the listbox renders another element.
  await userEvent.keyboard("zz");
  await expect.element(listbox).toHaveTextContent("No results");
  await userEvent.keyboard("{Escape}");
  await expect.element(listbox).not.toBeInTheDocument();
  await expect.element(dialog).toBeVisible();
  await expect.element(combobox).toHaveFocus();
  // The dialog is the topmost popup again, so the next Escape closes it.
  await userEvent.keyboard("{Escape}");
  await expect.element(dialog).not.toBeInTheDocument();
});

// https://github.com/ariakit/ariakit/issues/7728
test("Escape closes the Combobox popover before a Dialog outside its tree after the Dialog element changes", async () => {
  const dialog = page.getByRole("dialog", { name: "Offer" });
  const combobox = page.getByRole("combobox", { name: "Spread" });
  const listbox = page.getByRole("listbox", { name: "Spread" });

  await page.getByRole("button", { name: "Open offer" }).click();
  await expect.element(dialog).toHaveProperty("tagName", "DIV");
  combobox.element().focus();
  await userEvent.keyboard("{ArrowDown}");
  await expect.element(listbox).toBeVisible();
  // The field has a value, so the offer renders another element.
  await userEvent.keyboard("a");
  await expect.element(dialog).toHaveProperty("tagName", "SECTION");
  await expect.element(listbox).toBeVisible();
  await userEvent.keyboard("{Escape}");
  await expect.element(listbox).not.toBeInTheDocument();
  await expect.element(dialog).toBeVisible();
  await expect.element(combobox).toHaveFocus();
  // The dialog is the topmost popup again, so the next Escape closes it.
  await userEvent.keyboard("{Escape}");
  await expect.element(dialog).not.toBeInTheDocument();
});

// https://github.com/ariakit/ariakit/issues/7728
test("Clicking an element that appears after the Popover opened keeps it open after the Dialog element changes", async () => {
  const recipeDialog = page.getByRole("dialog", { name: "Recipe" });
  const commentsDialog = page.getByRole("dialog", { name: "Comments" });

  await page.getByRole("button", { name: "Open recipe" }).click();
  await expect.element(recipeDialog).toHaveProperty("tagName", "DIV");
  await page.getByRole("button", { name: "Add comment" }).click();
  await expect.element(commentsDialog).toBeVisible();
  await expect
    .element(page.getByRole("textbox", { name: "Comment text" }))
    .toHaveFocus();
  // The field has a value, so the recipe renders another element and the send
  // button appears.
  await userEvent.keyboard("a");
  await expect.element(recipeDialog).toHaveProperty("tagName", "SECTION");
  // The popover has had focus, so only the elements that were in the page when
  // it opened count as outside, and the send button isn't one of them.
  await page.getByRole("button", { name: "Send comment" }).click();
  await expect.element(commentsDialog).toBeVisible();
});

// https://github.com/ariakit/ariakit/issues/7722
test("Escape closes the Combobox popover before a Dialog outside its tree after the Dialog id and portal change", async () => {
  const dialog = page.getByRole("dialog", { name: "Banner" });
  const combobox = page.getByRole("combobox", { name: "Dip" });
  const listbox = page.getByRole("listbox", { name: "Dip" });

  await page.getByRole("button", { name: "Open banner" }).click();
  await expect.element(dialog).toHaveAttribute("id", "banner-empty");
  combobox.element().focus();
  await userEvent.keyboard("{ArrowDown}");
  await expect.element(listbox).toBeVisible();
  // The field has a value, so the banner moves and gets another id.
  await userEvent.keyboard("a");
  await expect.element(dialog).toHaveAttribute("id", "banner-filled");
  await expect.element(listbox).toBeVisible();
  await userEvent.keyboard("{Escape}");
  await expect.element(listbox).not.toBeInTheDocument();
  await expect.element(dialog).toBeVisible();
  await expect.element(combobox).toHaveFocus();
  // The dialog is the topmost popup again, so the next Escape closes it.
  await userEvent.keyboard("{Escape}");
  await expect.element(dialog).not.toBeInTheDocument();
});

// https://github.com/ariakit/ariakit/issues/7733
test("Escape closes the Combobox popover before a Dialog outside its tree after the Dialog moves to a portal", async () => {
  const combobox = page.getByRole("combobox", { name: "Jam" });
  const listbox = page.getByRole("listbox", { name: "Jam" });
  const dialog = page.getByRole("dialog", { name: "Coupon" });

  const counter = page.getByRole("region", { name: "Jam counter" });
  await page.getByRole("button", { name: "Open coupon" }).click();
  await expect
    .element(counter.getByRole("dialog", { name: "Coupon" }))
    .toBeVisible();
  combobox.element().focus();
  await userEvent.keyboard("{ArrowDown}");
  await expect.element(listbox).toBeVisible();
  // The field has a value, so the coupon moves out of the counter to a portal.
  await userEvent.keyboard("a");
  await expect
    .element(counter.getByRole("dialog", { name: "Coupon" }))
    .toHaveLength(0);
  await expect.element(dialog).toBeVisible();
  await expect.element(listbox).toBeVisible();
  await userEvent.keyboard("{Escape}");
  await expect.element(listbox).not.toBeInTheDocument();
  await expect.element(dialog).toBeVisible();
  await expect.element(combobox).toHaveFocus();
  // The dialog is the topmost popup again, so the next Escape closes it.
  await userEvent.keyboard("{Escape}");
  await expect.element(dialog).not.toBeInTheDocument();
});

// https://github.com/ariakit/ariakit/issues/7733
test("Escape closes the Combobox popover before a Dialog outside its tree after the Dialog moves to a portal and back", async () => {
  const combobox = page.getByRole("combobox", { name: "Jam" });
  const listbox = page.getByRole("listbox", { name: "Jam" });
  const dialog = page.getByRole("dialog", { name: "Coupon" });

  const counter = page.getByRole("region", { name: "Jam counter" });
  await page.getByRole("button", { name: "Open coupon" }).click();
  await expect
    .element(counter.getByRole("dialog", { name: "Coupon" }))
    .toBeVisible();
  combobox.element().focus();
  await userEvent.keyboard("{ArrowDown}");
  await expect.element(listbox).toBeVisible();
  // The field has a value, so the coupon moves out of the counter to a portal.
  await userEvent.keyboard("a");
  await expect
    .element(counter.getByRole("dialog", { name: "Coupon" }))
    .toHaveLength(0);
  await expect.element(dialog).toBeVisible();
  // The field is empty again, so the coupon moves back to the counter.
  await userEvent.keyboard("{Backspace}");
  await expect
    .element(counter.getByRole("dialog", { name: "Coupon" }))
    .toBeVisible();
  await expect.element(listbox).toBeVisible();
  await userEvent.keyboard("{Escape}");
  await expect.element(listbox).not.toBeInTheDocument();
  await expect.element(dialog).toBeVisible();
  await expect.element(combobox).toHaveFocus();
  // The dialog is the topmost popup again, so the next Escape closes it.
  await userEvent.keyboard("{Escape}");
  await expect.element(dialog).not.toBeInTheDocument();
});

// https://github.com/ariakit/ariakit/issues/7733
test("Escape closes the Combobox popover before a Dialog outside its tree after the Dialog moves to a new portal node", async () => {
  const combobox = page.getByRole("combobox", { name: "Syrup" });
  const listbox = page.getByRole("listbox", { name: "Syrup" });
  const dialog = page.getByRole("dialog", { name: "Voucher" });

  const counter = page.getByRole("region", { name: "Syrup counter" });
  await page.getByRole("button", { name: "Open voucher" }).click();
  await expect
    .element(counter.getByRole("dialog", { name: "Voucher" }))
    .toBeVisible();
  combobox.element().focus();
  await userEvent.keyboard("{ArrowDown}");
  await expect.element(listbox).toBeVisible();
  // The field has a value, so the voucher moves out of the counter to the
  // default portal.
  await userEvent.keyboard("a");
  await expect
    .element(counter.getByRole("dialog", { name: "Voucher" }))
    .toHaveLength(0);
  await expect.element(dialog).toBeVisible();
  await expect.element(listbox).toBeVisible();
  await userEvent.keyboard("{Escape}");
  await expect.element(listbox).not.toBeInTheDocument();
  await expect.element(dialog).toBeVisible();
  await expect.element(combobox).toHaveFocus();
  // The dialog is the topmost popup again, so the next Escape closes it.
  await userEvent.keyboard("{Escape}");
  await expect.element(dialog).not.toBeInTheDocument();
});

// https://github.com/ariakit/ariakit/issues/7733
test("Escape closes the modal Dialog before a Dialog outside its tree after that Dialog moves to a portal", async () => {
  const ticketDialog = page.getByRole("dialog", { name: "Ticket" });
  const openSettingsButton = page.getByRole("button", {
    name: "Open settings",
  });

  // The modal dialog disables the page around it, so these queries include the
  // elements that aren't exposed.
  const counter = page.getByRole("region", {
    name: "Honey counter",
    includeHidden: true,
  });
  const ticket = page.getByRole("dialog", {
    name: "Ticket",
    includeHidden: true,
  });
  await page.getByRole("button", { name: "Open ticket" }).click();
  await expect.element(ticketDialog).toBeVisible();
  await openSettingsButton.click();
  await expect
    .element(page.getByRole("textbox", { name: "Honey" }))
    .toHaveFocus();
  await expect
    .element(
      counter.getByRole("dialog", { name: "Ticket", includeHidden: true }),
    )
    .toBeVisible();
  // The field has a value, so the ticket moves out of the counter to a portal.
  await userEvent.keyboard("a");
  await expect
    .element(
      counter.getByRole("dialog", { name: "Ticket", includeHidden: true }),
    )
    .toHaveLength(0);
  await expect.element(ticket).toBeVisible();
  // The settings are modal, so they disable the ticket in its new portal node.
  expect(ticket.element().closest("[inert]")).not.toBeNull();
  await userEvent.keyboard("{Escape}");
  await expect
    .element(page.getByRole("dialog", { name: "Settings" }))
    .not.toBeInTheDocument();
  await expect.element(ticketDialog).toBeVisible();
  await expect.element(openSettingsButton).toHaveFocus();
  // The ticket is the topmost popup again, so the next Escape closes it.
  await userEvent.keyboard("{Escape}");
  await expect.element(ticketDialog).not.toBeInTheDocument();
});

// https://github.com/ariakit/ariakit/issues/7751
test("Escape closes the Combobox popover before a Popover outside its tree after the Popover moves out of a portal", async () => {
  const dialog = page.getByRole("dialog", { name: "Tip" });
  const combobox = page.getByRole("combobox", { name: "Tea" });
  const listbox = page.getByRole("listbox", { name: "Tea" });

  const counter = page.getByRole("region", { name: "Tea counter" });
  await page.getByRole("button", { name: "Open tip" }).click();
  await expect.element(dialog).toBeVisible();
  await expect
    .element(counter.getByRole("dialog", { name: "Tip" }))
    .toHaveLength(0);
  combobox.element().focus();
  await userEvent.keyboard("{ArrowDown}");
  await expect.element(listbox).toBeVisible();
  // The field has a value, so the tip moves out of its portal to the counter.
  await userEvent.keyboard("a");
  await expect
    .element(counter.getByRole("dialog", { name: "Tip" }))
    .toBeVisible();
  await expect.element(listbox).toBeVisible();
  await userEvent.keyboard("{Escape}");
  await expect.element(listbox).not.toBeInTheDocument();
  await expect.element(dialog).toBeVisible();
  await expect.element(combobox).toHaveFocus();
  // The popover is the topmost popup again, so the next Escape closes it.
  await userEvent.keyboard("{Escape}");
  await expect.element(dialog).not.toBeInTheDocument();
});

// https://github.com/ariakit/ariakit/issues/7751
test("Escape closes the Combobox popover before a Menu outside its tree after the Menu moves out of a portal", async () => {
  const menu = page.getByRole("menu", { name: "Extras" });
  const combobox = page.getByRole("combobox", { name: "Juice" });
  const listbox = page.getByRole("listbox", { name: "Juice" });

  const counter = page.getByRole("region", { name: "Juice counter" });
  await page.getByRole("button", { name: "Extras" }).click();
  await expect.element(menu).toBeVisible();
  await expect
    .element(counter.getByRole("menu", { name: "Extras" }))
    .toHaveLength(0);
  combobox.element().focus();
  await userEvent.keyboard("{ArrowDown}");
  await expect.element(listbox).toBeVisible();
  // The field has a value, so the menu moves out of its portal to the counter.
  await userEvent.keyboard("a");
  await expect
    .element(counter.getByRole("menu", { name: "Extras" }))
    .toBeVisible();
  await expect.element(listbox).toBeVisible();
  await userEvent.keyboard("{Escape}");
  await expect.element(listbox).not.toBeInTheDocument();
  await expect.element(menu).toBeVisible();
  await expect.element(combobox).toHaveFocus();
  // The menu is the topmost popup again, so the next Escape closes it.
  await userEvent.keyboard("{Escape}");
  await expect.element(menu).not.toBeInTheDocument();
});

// https://github.com/ariakit/ariakit/issues/7751
test("Escape closes the modal Dialog before a Popover outside its tree after that Popover moves out of a portal", async () => {
  const receiptDialog = page.getByRole("dialog", { name: "Receipt" });
  const openPreferencesButton = page.getByRole("button", {
    name: "Open preferences",
  });

  // The modal dialog disables the page around it, so these queries include the
  // elements that aren't exposed.
  const counter = page.getByRole("region", {
    name: "Cider counter",
    includeHidden: true,
  });
  const receipt = page.getByRole("dialog", {
    name: "Receipt",
    includeHidden: true,
  });
  await page.getByRole("button", { name: "Open receipt" }).click();
  await expect.element(receiptDialog).toBeVisible();
  await openPreferencesButton.click();
  await expect
    .element(page.getByRole("textbox", { name: "Cider" }))
    .toHaveFocus();
  await expect.element(receipt).toBeVisible();
  await expect
    .element(
      counter.getByRole("dialog", { name: "Receipt", includeHidden: true }),
    )
    .toHaveLength(0);
  // The field has a value, so the receipt moves out of its portal to the
  // counter.
  await userEvent.keyboard("a");
  await expect
    .element(
      counter.getByRole("dialog", { name: "Receipt", includeHidden: true }),
    )
    .toBeVisible();
  // The preferences are modal, so they disable the receipt in the counter.
  expect(receipt.element().closest("[inert]")).not.toBeNull();
  await userEvent.keyboard("{Escape}");
  await expect
    .element(page.getByRole("dialog", { name: "Preferences" }))
    .not.toBeInTheDocument();
  await expect.element(receiptDialog).toBeVisible();
  await expect.element(openPreferencesButton).toHaveFocus();
  // The receipt is the topmost popup again, so the next Escape closes it.
  await userEvent.keyboard("{Escape}");
  await expect.element(receiptDialog).not.toBeInTheDocument();
});

// https://github.com/ariakit/ariakit/issues/7764
test("Clicking the backdrop of a Dialog closes the Combobox popover that opened after it after the Dialog moves out of a portal", async () => {
  const dialog = page.getByRole("dialog", { name: "Flyer" });
  const listbox = page.getByRole("listbox", { name: "Milk" });

  const counter = page.getByRole("region", { name: "Milk counter" });
  await page.getByRole("button", { name: "Open flyer" }).click();
  await expect.element(dialog).toBeVisible();
  await expect.element(counter.getByRole("presentation")).toHaveLength(0);
  await page.getByRole("combobox", { name: "Milk" }).click();
  await expect.element(listbox).toBeVisible();
  // The field has a value, so the flyer and its backdrop move out of their
  // portal to the counter.
  await userEvent.keyboard("a");
  await expect
    .element(counter.getByRole("dialog", { name: "Flyer" }))
    .toBeVisible();
  await expect.element(listbox).toBeVisible();
  // The backdrop in the counter is outside both popups, so a click on it closes
  // them.
  await counter.getByRole("presentation").click({ position: backdropCorner });
  await expect.element(dialog).not.toBeInTheDocument();
  await expect.element(listbox).not.toBeInTheDocument();
});

// https://github.com/ariakit/ariakit/issues/7764
test("Clicking the backdrop of a Popover closes the Combobox popover that opened after it after the Popover moves out of a portal", async () => {
  const dialog = page.getByRole("dialog", { name: "Leaflet" });
  const listbox = page.getByRole("listbox", { name: "Butter" });

  const counter = page.getByRole("region", { name: "Butter counter" });
  await page.getByRole("button", { name: "Open leaflet" }).click();
  await expect.element(dialog).toBeVisible();
  await expect.element(counter.getByRole("presentation")).toHaveLength(0);
  await page.getByRole("combobox", { name: "Butter" }).click();
  await expect.element(listbox).toBeVisible();
  // The field has a value, so the leaflet and its backdrop move out of their
  // portal to the counter.
  await userEvent.keyboard("a");
  await expect
    .element(counter.getByRole("dialog", { name: "Leaflet" }))
    .toBeVisible();
  await expect.element(listbox).toBeVisible();
  // The backdrop in the counter is outside both popups, so a click on it closes
  // them.
  await counter.getByRole("presentation").click({ position: backdropCorner });
  await expect.element(dialog).not.toBeInTheDocument();
  await expect.element(listbox).not.toBeInTheDocument();
});

// https://github.com/ariakit/ariakit/issues/7764
test("Clicking the backdrop of a Dialog under the modal Dialog keeps it open after that Dialog moves out of a portal", async () => {
  const posterDialog = page.getByRole("dialog", { name: "Poster" });

  // The modal dialog disables the page around it, so these queries include the
  // elements that aren't exposed.
  const counter = page.getByRole("region", {
    name: "Cream counter",
    includeHidden: true,
  });
  const backdrop = counter.getByRole("presentation", { includeHidden: true });
  await page.getByRole("button", { name: "Open poster" }).click();
  await expect.element(posterDialog).toBeVisible();
  await page.getByRole("button", { name: "Open options" }).click();
  await expect
    .element(page.getByRole("textbox", { name: "Cream" }))
    .toHaveFocus();
  await expect
    .element(page.getByRole("dialog", { name: "Poster", includeHidden: true }))
    .toBeVisible();
  await expect.element(backdrop).toHaveLength(0);
  // The field has a value, so the poster and its backdrop move out of their
  // portal to the counter.
  await userEvent.keyboard("a");
  await expect
    .element(
      counter.getByRole("dialog", { name: "Poster", includeHidden: true }),
    )
    .toBeVisible();
  // The options are modal, so they disable the backdrop in the counter.
  expect(backdrop.element().closest("[inert]")).not.toBeNull();
  // A disabled element isn't a pointer target, so the locator can't click the
  // backdrop. The mouse presses the same point of the backdrop instead.
  const box = backdrop.element().getBoundingClientRect();
  await userEvent.pointer({
    coords: { x: box.x + backdropCorner.x, y: box.y + backdropCorner.y },
    keys: "[MouseLeft]",
  });
  // The press goes through the backdrop to the page, which is outside the
  // options, so it closes only the options.
  await expect
    .element(page.getByRole("dialog", { name: "Options" }))
    .not.toBeInTheDocument();
  await expect.element(posterDialog).toBeVisible();
  // The poster is the topmost popup again, so a click on its backdrop closes
  // it.
  await counter.getByRole("presentation").click({ position: backdropCorner });
  await expect.element(posterDialog).not.toBeInTheDocument();
});

// https://github.com/ariakit/ariakit/issues/7772
test("Clicking the backdrop of a Dialog closes the Combobox popover that opened after it after the Dialog gets that backdrop", async () => {
  const dialog = page.getByRole("dialog", { name: "Sign" });
  const listbox = page.getByRole("listbox", { name: "Yogurt" });

  const counter = page.getByRole("region", { name: "Yogurt counter" });
  await page.getByRole("button", { name: "Open sign" }).click();
  await expect.element(dialog).toBeVisible();
  await page.getByRole("combobox", { name: "Yogurt" }).click();
  await expect.element(listbox).toBeVisible();
  await expect.element(counter.getByRole("presentation")).toHaveLength(0);
  // The field has a value, so the sign gets its backdrop.
  await userEvent.keyboard("a");
  await expect.element(counter.getByRole("presentation")).toBeVisible();
  await expect.element(listbox).toBeVisible();
  // The new backdrop is outside both popups, so a click on it closes them.
  await counter.getByRole("presentation").click({ position: backdropCorner });
  await expect.element(dialog).not.toBeInTheDocument();
  await expect.element(listbox).not.toBeInTheDocument();
});

// https://github.com/ariakit/ariakit/issues/7772
test("Clicking the backdrop of a Popover closes the Combobox popover that opened after it after the Popover gets that backdrop", async () => {
  const dialog = page.getByRole("dialog", { name: "Badge" });
  const listbox = page.getByRole("listbox", { name: "Kefir" });

  const counter = page.getByRole("region", { name: "Kefir counter" });
  await page.getByRole("button", { name: "Open badge" }).click();
  await expect.element(dialog).toBeVisible();
  await page.getByRole("combobox", { name: "Kefir" }).click();
  await expect.element(listbox).toBeVisible();
  await expect.element(counter.getByRole("presentation")).toHaveLength(0);
  // The field has a value, so the badge gets its backdrop.
  await userEvent.keyboard("a");
  await expect.element(counter.getByRole("presentation")).toBeVisible();
  await expect.element(listbox).toBeVisible();
  // The new backdrop is outside both popups, so a click on it closes them.
  await counter.getByRole("presentation").click({ position: backdropCorner });
  await expect.element(dialog).not.toBeInTheDocument();
  await expect.element(listbox).not.toBeInTheDocument();
});

// https://github.com/ariakit/ariakit/issues/7772
test("Clicking the backdrop of a Dialog under the modal Dialog keeps it open after that Dialog gets that backdrop", async () => {
  const placardDialog = page.getByRole("dialog", { name: "Placard" });

  // The modal dialog disables the page around it, so these queries include the
  // elements that aren't exposed.
  const counter = page.getByRole("region", {
    name: "Custard counter",
    includeHidden: true,
  });
  const backdrop = counter.getByRole("presentation", { includeHidden: true });
  await page.getByRole("button", { name: "Open placard" }).click();
  await expect.element(placardDialog).toBeVisible();
  await page.getByRole("button", { name: "Open choices" }).click();
  await expect
    .element(page.getByRole("textbox", { name: "Custard" }))
    .toHaveFocus();
  await expect
    .element(page.getByRole("dialog", { name: "Placard", includeHidden: true }))
    .toBeVisible();
  await expect.element(backdrop).toHaveLength(0);
  // The field has a value, so the placard gets its backdrop.
  await userEvent.keyboard("a");
  await expect.element(backdrop).toBeVisible();
  // The choices are modal, so they disable the new backdrop.
  expect(backdrop.element().closest("[inert]")).not.toBeNull();
  // A disabled element isn't a pointer target, so the locator can't click the
  // backdrop. The mouse presses the same point of the backdrop instead.
  const box = backdrop.element().getBoundingClientRect();
  await userEvent.pointer({
    coords: { x: box.x + backdropCorner.x, y: box.y + backdropCorner.y },
    keys: "[MouseLeft]",
  });
  // The press goes through the backdrop to the page, which is outside the
  // choices, so it closes only the choices.
  await expect
    .element(page.getByRole("dialog", { name: "Choices" }))
    .not.toBeInTheDocument();
  await expect.element(placardDialog).toBeVisible();
  // The placard is the topmost popup again, so a click on its backdrop closes
  // it.
  await counter.getByRole("presentation").click({ position: backdropCorner });
  await expect.element(placardDialog).not.toBeInTheDocument();
});

// https://github.com/ariakit/ariakit/issues/7772
test("Clicking the backdrop of a Dialog closes the Dialog after the backdrop element changes", async () => {
  const dialog = page.getByRole("dialog", { name: "Pennant" });
  const listbox = page.getByRole("listbox", { name: "Ghee" });

  const counter = page.getByRole("region", { name: "Ghee counter" });
  await page.getByRole("button", { name: "Open pennant" }).click();
  await expect.element(dialog).toBeVisible();
  await expect.element(dialog).toHaveStyle({ zIndex: "1" });
  await expect
    .element(counter.getByRole("presentation"))
    .toHaveStyle({ zIndex: "1" });
  await expect
    .element(counter.getByRole("presentation"))
    .toHaveStyle("background-color: rgba(0, 0, 0, 0)");
  await page.getByRole("combobox", { name: "Ghee" }).click();
  await expect.element(listbox).toBeVisible();
  // The field has a value, so the dim backdrop replaces the clear one.
  await userEvent.keyboard("a");
  await expect
    .element(counter.getByRole("presentation"))
    .toHaveStyle("background-color: rgba(0, 0, 0, 0.1)");
  await expect
    .element(counter.getByRole("presentation"))
    .toHaveStyle({ zIndex: "1" });
  // The listbox closes first, so the pennant is the only open popup.
  await userEvent.keyboard("{Escape}");
  await expect.element(listbox).not.toBeInTheDocument();
  await expect.element(dialog).toBeVisible();
  // The new backdrop is outside the pennant, so a click on it closes the
  // pennant.
  await counter.getByRole("presentation").click({ position: backdropCorner });
  await expect.element(dialog).not.toBeInTheDocument();
});

// https://github.com/ariakit/ariakit/issues/7772
test("Clicking the backdrop of a Dialog closes the Combobox popover that opened after it after the backdrop element changes", async () => {
  const dialog = page.getByRole("dialog", { name: "Pennant" });
  const listbox = page.getByRole("listbox", { name: "Ghee" });

  const counter = page.getByRole("region", { name: "Ghee counter" });
  await page.getByRole("button", { name: "Open pennant" }).click();
  await expect.element(dialog).toBeVisible();
  await page.getByRole("combobox", { name: "Ghee" }).click();
  await expect.element(listbox).toBeVisible();
  // The field has a value, so the dim backdrop replaces the clear one.
  await userEvent.keyboard("a");
  await expect
    .element(counter.getByRole("presentation"))
    .toHaveStyle("background-color: rgba(0, 0, 0, 0.1)");
  await expect.element(listbox).toBeVisible();
  // The new backdrop is outside both popups, so a click on it closes them. The
  // listbox goes first here, because the test above covers the pennant.
  await counter.getByRole("presentation").click({ position: backdropCorner });
  await expect.element(listbox).not.toBeInTheDocument();
  await expect.element(dialog).not.toBeInTheDocument();
});

// https://github.com/ariakit/ariakit/issues/7774
test("The modal Dialog keeps the modal Dialog that opened after it enabled after it moves out of a portal", async () => {
  const invoiceDialog = page.getByRole("dialog", { name: "Invoice" });

  // The modal dialogs disable the page around them, so these queries include
  // the elements that aren't exposed.
  const counter = page.getByRole("region", {
    name: "Sugar counter",
    includeHidden: true,
  });
  const invoice = counter.getByRole("dialog", {
    name: "Invoice",
    includeHidden: true,
  });
  await page.getByRole("button", { name: "Open invoice" }).click();
  await expect.element(invoiceDialog).toBeVisible();
  await page.getByRole("button", { name: "Open discount" }).click();
  await expect
    .element(page.getByRole("textbox", { name: "Sugar" }))
    .toHaveFocus();
  await expect.element(invoice).toHaveLength(0);
  // The field has a value, so the invoice moves out of its portal to the
  // counter.
  await userEvent.keyboard("a");
  await expect.element(invoice).toBeVisible();
  // The discount opened after the invoice, so the invoice doesn't disable it.
  // The field keeps the focus, and the pointer can reach the button.
  await expectFocusKept("Sugar");
  await page.getByRole("button", { name: "Add sugar" }).click();
  await expect.element(page.getByText("Sugar jars: 1")).toBeVisible();
  await userEvent.keyboard("{Escape}");
  await expect
    .element(page.getByRole("dialog", { name: "Discount" }))
    .not.toBeInTheDocument();
  await expect.element(invoiceDialog).toBeVisible();
  // The invoice is modal, so it still disables the counter around it.
  expect(
    counter
      .getByRole("button", { name: "Open invoice", includeHidden: true })
      .element()
      .closest("[inert]"),
  ).not.toBeNull();
  // The invoice is the topmost popup again, so the next Escape closes it.
  await userEvent.keyboard("{Escape}");
  await expect.element(invoiceDialog).not.toBeInTheDocument();
});

// https://github.com/ariakit/ariakit/issues/7774
test("The modal Dialog keeps the modal Dialog that opened after it enabled after it moves to a portal", async () => {
  const billDialog = page.getByRole("dialog", { name: "Bill" });

  // The modal dialogs disable the page around them, so these queries include
  // the elements that aren't exposed.
  const counter = page.getByRole("region", {
    name: "Salt counter",
    includeHidden: true,
  });
  const bill = counter.getByRole("dialog", {
    name: "Bill",
    includeHidden: true,
  });
  await page.getByRole("button", { name: "Open bill" }).click();
  await expect.element(billDialog).toBeVisible();
  await page.getByRole("button", { name: "Open refund" }).click();
  await expect
    .element(page.getByRole("textbox", { name: "Salt" }))
    .toHaveFocus();
  await expect.element(bill).toBeVisible();
  // The field has a value, so the bill moves out of the counter to a portal.
  await userEvent.keyboard("a");
  await expect.element(bill).toHaveLength(0);
  await expect
    .element(page.getByRole("dialog", { name: "Bill", includeHidden: true }))
    .toBeVisible();
  // The refund opened after the bill, so the bill doesn't disable it. The field
  // keeps the focus, and the pointer can reach the button.
  await expectFocusKept("Salt");
  await page.getByRole("button", { name: "Add salt" }).click();
  await expect.element(page.getByText("Salt jars: 1")).toBeVisible();
  await userEvent.keyboard("{Escape}");
  await expect
    .element(page.getByRole("dialog", { name: "Refund" }))
    .not.toBeInTheDocument();
  await expect.element(billDialog).toBeVisible();
  // The bill is modal, so it still disables the counter that it left.
  expect(
    counter
      .getByRole("button", { name: "Open bill", includeHidden: true })
      .element()
      .closest("[inert]"),
  ).not.toBeNull();
  // The bill is the topmost popup again, so the next Escape closes it.
  await userEvent.keyboard("{Escape}");
  await expect.element(billDialog).not.toBeInTheDocument();
});

// https://github.com/ariakit/ariakit/issues/7774
test("The modal Dialog keeps the modal Dialog that opened next to it enabled after it moves to a portal", async () => {
  const quoteDialog = page.getByRole("dialog", { name: "Quote" });

  // The modal dialogs disable the page around them, so these queries include
  // the elements that aren't exposed.
  const counter = page.getByRole("region", {
    name: "Pepper counter",
    includeHidden: true,
  });
  const quote = counter.getByRole("dialog", {
    name: "Quote",
    includeHidden: true,
  });
  await page.getByRole("button", { name: "Open quote" }).click();
  await expect.element(quoteDialog).toBeVisible();
  await page.getByRole("button", { name: "Open deposit" }).click();
  await expect
    .element(page.getByRole("textbox", { name: "Pepper" }))
    .toHaveFocus();
  await expect.element(quote).toBeVisible();
  // The deposit renders in the counter too, and it stays there when the field
  // has a value and the quote moves out of the counter to a portal.
  await userEvent.keyboard("a");
  await expect.element(quote).toHaveLength(0);
  await expect
    .element(page.getByRole("dialog", { name: "Quote", includeHidden: true }))
    .toBeVisible();
  await expect
    .element(counter.getByRole("dialog", { name: "Deposit" }))
    .toBeVisible();
  // The deposit opened after the quote, so the quote doesn't disable it. The
  // field keeps the focus, and the pointer can reach the button.
  await expectFocusKept("Pepper");
  await page.getByRole("button", { name: "Add pepper" }).click();
  await expect.element(page.getByText("Pepper jars: 1")).toBeVisible();
  await userEvent.keyboard("{Escape}");
  await expect
    .element(page.getByRole("dialog", { name: "Deposit" }))
    .not.toBeInTheDocument();
  await expect.element(quoteDialog).toBeVisible();
  // The quote is modal, so it still disables the counter that it left.
  expect(
    counter
      .getByRole("button", { name: "Open quote", includeHidden: true })
      .element()
      .closest("[inert]"),
  ).not.toBeNull();
  // The quote is the topmost popup again, so the next Escape closes it.
  await userEvent.keyboard("{Escape}");
  await expect.element(quoteDialog).not.toBeInTheDocument();
});

// https://github.com/ariakit/ariakit/issues/7774
test("The modal Dialog keeps the modal Dialog that opened after it enabled after it moves to a new portal node", async () => {
  const estimateDialog = page.getByRole("dialog", { name: "Estimate" });

  // The modal dialogs disable the page around them, so these queries include
  // the elements that aren't exposed.
  const counter = page.getByRole("region", {
    name: "Flour counter",
    includeHidden: true,
  });
  const estimate = counter.getByRole("dialog", {
    name: "Estimate",
    includeHidden: true,
  });
  await page.getByRole("button", { name: "Open estimate" }).click();
  await expect.element(estimateDialog).toBeVisible();
  await page.getByRole("button", { name: "Open rebate" }).click();
  await expect
    .element(page.getByRole("textbox", { name: "Flour" }))
    .toHaveFocus();
  await expect.element(estimate).toBeVisible();
  // The field has a value, so the estimate moves out of the slot in the counter
  // to the default portal node. Its portal stays on.
  await userEvent.keyboard("a");
  await expect.element(estimate).toHaveLength(0);
  await expect
    .element(
      page.getByRole("dialog", { name: "Estimate", includeHidden: true }),
    )
    .toBeVisible();
  // The rebate opened after the estimate, so the estimate doesn't disable it.
  // The field keeps the focus, and the pointer can reach the button.
  await expectFocusKept("Flour");
  await page.getByRole("button", { name: "Add flour" }).click();
  await expect.element(page.getByText("Flour jars: 1")).toBeVisible();
  await userEvent.keyboard("{Escape}");
  await expect
    .element(page.getByRole("dialog", { name: "Rebate" }))
    .not.toBeInTheDocument();
  await expect.element(estimateDialog).toBeVisible();
  // The estimate is modal, so it still disables the counter that it left.
  expect(
    counter
      .getByRole("button", { name: "Open estimate", includeHidden: true })
      .element()
      .closest("[inert]"),
  ).not.toBeNull();
  // The estimate is the topmost popup again, so the next Escape closes it.
  await userEvent.keyboard("{Escape}");
  await expect.element(estimateDialog).not.toBeInTheDocument();
});

// https://github.com/ariakit/ariakit/issues/7774
test("The modal Dialog nested in a modal Dialog still disables it after that Dialog moves out of a portal", async () => {
  const ledgerDialog = page.getByRole("dialog", { name: "Ledger" });
  const input = page.getByRole("textbox", { name: "Cocoa" });

  // The modal dialogs disable the page around them, so these queries include
  // the elements that aren't exposed.
  const counter = page.getByRole("region", {
    name: "Cocoa counter",
    includeHidden: true,
  });
  const ledger = counter.getByRole("dialog", {
    name: "Ledger",
    includeHidden: true,
  });
  await page.getByRole("button", { name: "Open ledger" }).click();
  await expect.element(ledgerDialog).toBeVisible();
  await page.getByRole("button", { name: "Open entry" }).click();
  await expect.element(input).toHaveFocus();
  await expect.element(ledger).toHaveLength(0);
  // The field has a value, so the ledger moves out of its portal to the
  // counter. The entry is inside the ledger, so React mounts it again.
  await userEvent.keyboard("a");
  await expect.element(ledger).toBeVisible();
  await expect.element(input).toHaveValue("a");
  await page.getByRole("button", { name: "Add cocoa" }).click();
  await expect.element(page.getByText("Cocoa jars: 1")).toBeVisible();
  // The entry is modal, so it still disables the ledger around it.
  expect(
    page
      .getByRole("button", { name: "Open entry", includeHidden: true })
      .element()
      .closest("[inert]"),
  ).not.toBeNull();
  await userEvent.keyboard("{Escape}");
  await expect
    .element(page.getByRole("dialog", { name: "Entry" }))
    .not.toBeInTheDocument();
  await expect.element(ledgerDialog).toBeVisible();
  // The ledger is modal, so it still disables the counter around it.
  expect(
    counter
      .getByRole("button", { name: "Open ledger", includeHidden: true })
      .element()
      .closest("[inert]"),
  ).not.toBeNull();
  // The ledger is the topmost popup again, so the next Escape closes it.
  await userEvent.keyboard("{Escape}");
  await expect.element(ledgerDialog).not.toBeInTheDocument();
});

// https://github.com/ariakit/ariakit/issues/7774
test("The modal Dialog still disables the elements around it after it moves between a shadow root and a portal", async () => {
  const openLabelButton = page.getByRole("button", { name: "Open label" });
  const dialog = page.getByRole("dialog", { name: "Label" });
  const moveLabelButton = page.getByRole("button", { name: "Move label" });

  // The modal dialog disables the page around it, so these queries include the
  // elements that aren't exposed.
  const counter = page.getByRole("region", {
    name: "Rice counter",
    includeHidden: true,
  });
  const opener = page.getByRole("button", {
    name: "Open label",
    includeHidden: true,
  });
  const isInShadowRoot = (element: Element) => {
    return element.getRootNode() !== element.ownerDocument;
  };
  await openLabelButton.click();
  await expect.element(dialog).toBeVisible();
  expect(isInShadowRoot(dialog.element())).toBe(true);
  // The label moves out of the shadow root to a portal in the document, so it
  // disables the page.
  await moveLabelButton.click();
  expect(isInShadowRoot(dialog.element())).toBe(false);
  expect(counter.element().closest("[inert]")).not.toBeNull();
  await userEvent.keyboard("{Escape}");
  await expect.element(dialog).not.toBeInTheDocument();
  // The label opens in the portal now. Then it moves to the shadow root, so it
  // disables the elements around it there.
  await openLabelButton.click();
  await expect.element(dialog).toBeVisible();
  await moveLabelButton.click();
  expect(isInShadowRoot(dialog.element())).toBe(true);
  expect(opener.element().closest("[inert]")).not.toBeNull();
  await userEvent.keyboard("{Escape}");
  await expect.element(dialog).not.toBeInTheDocument();
});
