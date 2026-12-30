import { expect, test } from "vitest";
import { page, userEvent } from "vitest/browser";
import type { Locator } from "vitest/browser";
import { flushFrames } from "#app/test-utils/browser.ts";

async function moveMouseTo(locator: Locator) {
  const box = locator.element().getBoundingClientRect();
  await userEvent.pointer({
    coords: { x: box.x + box.width / 2, y: box.y + box.height / 2 },
  });
}

async function expectTagName(locator: Locator, tagName: string) {
  await expect.poll(() => locator.element().tagName).toBe(tagName);
}

// https://github.com/ariakit/ariakit/issues/6863
test("keeps a ComboboxPopover open when interacting with a persistent element", async () => {
  const option = page.getByRole("option", { name: "Apple" });

  await page.getByRole("combobox", { name: "Fruit" }).click();
  await expect.element(option).toBeVisible();

  await page
    .getByRole("button", { name: "Persistent combobox action" })
    .click();
  await expect
    .element(page.getByRole("status"))
    .toHaveTextContent("Combobox actions: 1");
  // Outside interactions can request a close that React commits afterward. No
  // state tracks that commit when the popup must stay open.
  await flushFrames();
  await expect.element(option).toBeVisible();
});

// https://github.com/ariakit/ariakit/issues/6344
test("stays open when interacting with a persistent element before the dialog is focused", async () => {
  const dialog = page.getByRole("dialog", { name: "Dialog" });
  const input = page.getByRole("textbox", { name: "Notification field" });

  await page.getByRole("button", { name: "Open dialog" }).click();
  await expect.element(dialog).toBeVisible();

  // The dialog hasn't been focused yet (autoFocusOnShow={false}). Clicking the
  // persistent field must not close it.
  await input.click();
  await expect.element(input).toHaveFocus();
  // Outside interactions can request a close that React commits afterward. No
  // state tracks that commit when the popup must stay open.
  await flushFrames();
  await expect.element(dialog).toBeVisible();

  // Other interactions with the persistent region must not close it either.
  await page.getByRole("button", { name: "Dismiss notification" }).click();
  // Outside interactions can request a close that React commits afterward. No
  // state tracks that commit when the popup must stay open.
  await flushFrames();
  await expect.element(dialog).toBeVisible();
});

// https://github.com/ariakit/ariakit/issues/6344
test("stays open on right-clicking a persistent element before the dialog is focused", async () => {
  const dialog = page.getByRole("dialog", { name: "Dialog" });

  await page.getByRole("button", { name: "Open dialog" }).click();
  await expect.element(dialog).toBeVisible();

  await page
    .getByRole("textbox", { name: "Notification field" })
    .click({ button: "right" });
  // Outside interactions can request a close that React commits afterward. No
  // state tracks that commit when the popup must stay open.
  await flushFrames();
  await expect.element(dialog).toBeVisible();
});

// Regression for
// https://github.com/ariakit/ariakit/pull/6810#discussion_r3635586651
test("keeps persistent elements after replacing an open dialog node", async () => {
  const dialog = page.getByRole("dialog", { name: "Dialog" });
  const input = page.getByRole("textbox", { name: "Notification field" });

  await page.getByRole("button", { name: "Open dialog" }).click();
  await page.getByRole("button", { name: "Replace dialog element" }).click();
  await expectTagName(dialog, "SECTION");

  await input.click();
  await expect.element(input).toHaveFocus();
  // Outside interactions can request a close that React commits afterward. No
  // state tracks that commit when the popup must stay open.
  await flushFrames();
  await expect.element(dialog).toBeVisible();
});

// https://github.com/ariakit/ariakit/issues/7778
test("stays open on a newly inserted outside element after replacing a focused dialog", async () => {
  const insideFieldInput = page.getByRole("textbox", { name: "Inside field" });
  const notificationFieldInput = page.getByRole("textbox", {
    name: "Notification field",
  });
  const dialog = page.getByRole("dialog", { name: "Dialog" });
  const lateOutsideFieldInput = page.getByRole("textbox", {
    name: "Late outside field",
  });

  await page.getByRole("button", { name: "Open dialog" }).click();
  await insideFieldInput.click();
  await expect.element(insideFieldInput).toHaveFocus();

  // Replace the dialog element while focus is outside the dialog.
  await notificationFieldInput.click();
  await expect.element(notificationFieldInput).toHaveFocus();
  await page
    .getByRole("button", { name: "Replace dialog from notifications" })
    .click();
  await expectTagName(dialog, "SECTION");

  await page.getByRole("button", { name: "Add late outside field" }).click();
  await lateOutsideFieldInput.click();
  await expect.element(lateOutsideFieldInput).toHaveFocus();
  // The focus move is observable above, but the outside listener requests a
  // close that React commits afterward. No state tracks that commit.
  await flushFrames();
  await expect.element(dialog).toBeVisible();

  await page.getByRole("textbox", { name: "Outside field" }).click();
  await expect.element(dialog).not.toBeInTheDocument();
});

// https://github.com/ariakit/ariakit/issues/7778
test("closes on a newly inserted outside element after replacing a dialog that was not focused", async () => {
  const dialog = page.getByRole("dialog", { name: "Dialog" });

  await page.getByRole("button", { name: "Open dialog" }).click();
  await page
    .getByRole("button", { name: "Replace dialog from notifications" })
    .click();
  await expectTagName(dialog, "SECTION");

  await page.getByRole("button", { name: "Add late outside field" }).click();
  await page.getByRole("textbox", { name: "Late outside field" }).click();
  await expect.element(dialog).not.toBeInTheDocument();
});

test("stays open when interacting with a persistent shadow element", async () => {
  const dialog = page.getByRole("dialog", { name: "Dialog" });
  const insideFieldInput = page.getByRole("textbox", { name: "Inside field" });

  await page.getByRole("button", { name: "Open dialog" }).click();
  await expect.element(dialog).toBeVisible();

  const persistentInput = page.getByRole("textbox", {
    name: "Persistent shadow field",
  });
  await moveMouseTo(persistentInput);
  await userEvent.pointer("[MouseLeft>]");
  persistentInput.element().focus();
  await userEvent.pointer("[/MouseLeft]");
  // The parent document reports focus on the shadow host.
  await expect
    .poll(() => persistentInput.element().matches(":focus"))
    .toBe(true);
  // Outside interactions can request a close that React commits afterward. No
  // state tracks that commit when the popup must stay open.
  await flushFrames();
  await expect.element(dialog).toBeVisible();

  await insideFieldInput.click();
  const persistentButton = page.getByRole("button", {
    name: "Persistent shadow button",
  });
  await moveMouseTo(persistentButton);
  await userEvent.pointer("[MouseLeft>]");
  await userEvent.pointer("[/MouseLeft]");
  await expect.element(insideFieldInput).toHaveFocus();
  // Outside interactions can request a close that React commits afterward. No
  // state tracks that commit when the popup must stay open.
  await flushFrames();
  await expect.element(dialog).toBeVisible();
});

test("ignores focus events from disconnected shadow elements", async () => {
  const dialog = page.getByRole("dialog", { name: "Dialog" });

  await page.getByRole("button", { name: "Open dialog" }).click();
  await expect.element(dialog).toBeVisible();

  const input = page
    .getByRole("textbox", { name: "Disconnected shadow field" })
    .element();
  input.focus();
  expect(input.isConnected).toBe(false);
  // Outside interactions can request a close that React commits afterward. No
  // state tracks that commit when the popup must stay open.
  await flushFrames();
  await expect.element(dialog).toBeVisible();
});

test("closes when interacting inside an unrelated shadow root", async () => {
  const dialog = page.getByRole("dialog", { name: "Dialog" });

  await page.getByRole("button", { name: "Open dialog" }).click();
  await expect.element(dialog).toBeVisible();

  await page.getByRole("textbox", { name: "Inside field" }).click();
  await page.getByRole("textbox", { name: "Outside shadow field" }).click();
  await expect.element(dialog).not.toBeInTheDocument();
});

// Regression for
// https://github.com/ariakit/ariakit/pull/6810#discussion_r3635034591
test("closes when interacting with a same-id dialog in another root", async () => {
  const dialog = page.getByRole("dialog", { name: "Dialog" });

  await page.getByRole("button", { name: "Show shadow dialog" }).click();
  await page.getByRole("button", { name: "Open dialog" }).click();
  await expect.element(dialog).toBeVisible();

  await page.getByRole("textbox", { name: "Shadow dialog field" }).click();
  await expect.element(dialog).not.toBeInTheDocument();
});

// Regression for
// https://github.com/ariakit/ariakit/pull/6810#discussion_r3635035742
test("closes on a no-focus outside shadow click", async () => {
  const dialog = page.getByRole("dialog", { name: "Dialog" });

  await page.getByRole("button", { name: "Open dialog" }).click();
  await expect.element(dialog).toBeVisible();

  await page.getByRole("button", { name: "Outside shadow button" }).click();
  await expect.element(dialog).not.toBeInTheDocument();
});

// Regression for
// https://github.com/ariakit/ariakit/pull/6810#discussion_r3635035742
test("stays open when dragging from persistent shadow content", async () => {
  const dialog = page.getByRole("dialog", { name: "Dialog" });

  await page.getByRole("button", { name: "Open dialog" }).click();
  await expect.element(dialog).toBeVisible();

  const persistentButton = page.getByRole("button", {
    name: "Persistent shadow button",
  });
  const outsideButton = page.getByRole("button", {
    name: "Outside shadow button",
  });
  await moveMouseTo(persistentButton);
  await userEvent.pointer("[MouseLeft>]");
  await moveMouseTo(outsideButton);
  await userEvent.pointer("[/MouseLeft]");
  await expect.element(dialog).toBeVisible();
});
