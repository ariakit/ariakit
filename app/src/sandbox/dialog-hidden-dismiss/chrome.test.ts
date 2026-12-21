import { expect, test } from "vitest";
import { page, userEvent } from "vitest/browser";
import { isDismissExposed } from "#app/test-utils/browser/accessibility.ts";

// The unstyled modal has a backdrop over its controls. Use the keyboard to
// activate them, as a screen reader user does with the hidden dismiss button.
async function activate(name: string) {
  const button = page.getByRole("button", { name });
  button.element().focus();
  await expect.element(button).toHaveFocus();
  await userEvent.keyboard("{Enter}");
}

// Modal dialogs keep the fallback dismiss button so that screen reader users
// aren't trapped in them. It renders next to the dialog rather than inside it,
// so a dialog element whose role doesn't allow a `button` among its owned
// elements doesn't get one.
// https://github.com/ariakit/ariakit/issues/4270
// https://github.com/ariakit/ariakit/issues/7310
test("modal dialog without a dismiss element gets a hidden one", async () => {
  await page.getByRole("button", { name: "Terms" }).click();
  const dialog = page.getByRole("dialog", { name: "Terms" });
  await expect.element(dialog).toBeVisible();
  const dismiss = page.getByRole("button", { name: "Dismiss popup" });
  await expect.element(dismiss).toBeInTheDocument();
  await expect.element(dialog).not.toContainElement(dismiss);
  await expect.element(dialog.getByRole("button")).toHaveLength(0);
});

// Rendering it next to the dialog puts it outside every "inside the dialog"
// check, so the dialog has to keep treating it as its own.
// https://github.com/ariakit/ariakit/issues/7310
test("hidden dismiss closes the dialog and restores focus", async () => {
  const button = page.getByRole("button", { name: "Terms" });
  const dialog = page.getByRole("dialog", { name: "Terms" });

  await button.click();
  await expect.element(dialog).toBeVisible();
  await activate("Dismiss popup");
  await expect.element(dialog).not.toBeInTheDocument();
  await expect.element(button).toHaveFocus();
});

// https://github.com/ariakit/ariakit/issues/7310
test("escape closes the dialog from the hidden dismiss", async () => {
  const termsButton = page.getByRole("button", { name: "Terms" });
  const dialog = page.getByRole("dialog", { name: "Terms" });

  await termsButton.click();
  await expect.element(dialog).toBeVisible();
  page.getByRole("button", { name: "Dismiss popup" }).element().focus();
  await userEvent.keyboard("{Escape}");
  await expect.element(dialog).not.toBeInTheDocument();
  await expect.element(termsButton).toHaveFocus();
});

// A dialog that never takes focus keeps checking whether each event target is
// one of its own, and the hidden dismiss button renders outside it.
// https://github.com/ariakit/ariakit/issues/7310
test("hidden dismiss doesn't count as outside a dialog that never took focus", async () => {
  const dialog = page.getByRole("dialog", { name: "Preferences" });
  const dismissPopupButton = page.getByRole("button", {
    name: "Dismiss popup",
  });

  await page.getByRole("button", { name: "Preferences" }).click();
  await expect.element(dialog).toBeVisible();
  dismissPopupButton.element().focus();
  // The button is still there to be focused, which is already half the
  // assertion: closing the dialog would take it with it.
  await expect.element(dismissPopupButton).toHaveFocus();
  await expect.element(dialog).toBeVisible();
});

// https://github.com/ariakit/ariakit/issues/4270
test("modal dialog with a dismiss element gets no hidden one", async () => {
  await page.getByRole("button", { name: "Receipt" }).click();
  const dialog = page.getByRole("dialog", { name: "Receipt" });
  await expect.element(dialog).toBeVisible();
  await expect
    .element(page.getByRole("button", { name: "Dismiss popup" }))
    .not.toBeInTheDocument();
  await expect.element(dialog.getByRole("button")).toHaveLength(1);
  await expect
    .element(dialog.getByRole("button", { name: "Done" }))
    .toBeInTheDocument();
});

// A nested popover renders inline inside the dialog and stays rendered while
// closed, so its dismiss button is in the dialog's subtree before the user
// opens the popover. It closes the popover, so the dialog still needs its own
// fallback. https://github.com/ariakit/ariakit/issues/7321
test("dismiss owned by a nested popup doesn't replace the hidden one", async () => {
  const dismissPopupButton = page.getByRole("button", {
    name: "Dismiss popup",
  });
  const formattingDialog = page.getByRole("dialog", { name: "Formatting" });

  await page.getByRole("button", { name: "Compose" }).click();
  const dialog = page.getByRole("dialog", { name: "Compose" });
  await expect.element(dialog).toBeVisible();
  await expect.element(dialog).toContainElement(
    page.getByRole("button", {
      name: "Close formatting",
      includeHidden: true,
    }),
  );
  await expect.element(dismissPopupButton).toBeInTheDocument();

  await activate("Formatting");
  await expect.element(formattingDialog).toBeVisible();
  // The popover being open is when its dismiss button is on screen, and the
  // dialog still has no dismiss of its own.
  await expect.element(dismissPopupButton).toBeInTheDocument();

  await activate("Close formatting");
  await expect.element(formattingDialog).not.toBeInTheDocument();
  await expect.element(dialog).toBeVisible();
  await expect.element(dismissPopupButton).toBeInTheDocument();
});

// A dismiss button the dialog does own is still its own when a nested popup's
// comes first in document order, and when it sits in a wrapper element rather
// than directly under the dialog.
// https://github.com/ariakit/ariakit/issues/7321
test("dialog owning a dismiss after a nested popup's gets no hidden one", async () => {
  await page.getByRole("button", { name: "Share" }).click();
  const dialog = page.getByRole("dialog", { name: "Share" });
  await expect.element(dialog).toBeVisible();
  await expect.element(dialog).toContainElement(
    page.getByRole("button", {
      name: "Close permissions",
      includeHidden: true,
    }),
  );
  await expect
    .element(dialog.getByRole("button", { name: "Cancel" }))
    .toBeInTheDocument();
  await expect
    .element(page.getByRole("button", { name: "Dismiss popup" }))
    .not.toBeInTheDocument();
});

// The same composition through the menu modules. A submenu is never modal, so
// it renders inline inside the modal menu, and its dismiss button closes the
// submenu alone. https://github.com/ariakit/ariakit/issues/7321
test("dismiss owned by a submenu doesn't replace the hidden one", async () => {
  const dismissPopupButton = page.getByRole("button", {
    name: "Dismiss popup",
  });

  await page.getByRole("button", { name: "Tools" }).click();
  const menu = page.getByRole("menu", { name: "Tools" });
  await expect.element(menu).toBeVisible();
  await expect
    .element(menu)
    .toContainElement(
      page.getByRole("button", { name: "Close submenu", includeHidden: true }),
    );
  await expect.element(dismissPopupButton).toBeInTheDocument();

  // Same again once the submenu is open, which is when its dismiss button is on
  // screen and the modal menu still has no dismiss of its own.
  await page.getByRole("menuitem", { name: "More" }).click();
  await expect.element(page.getByRole("menu", { name: "More" })).toBeVisible();
  await expect.element(dismissPopupButton).toBeInTheDocument();
});

// Whether the dialog needs the fallback can change while it stays open. A
// dialog that loads its content gains a dismiss control, and the fallback has
// to step aside instead of leaving two of them behind.
// https://github.com/ariakit/ariakit/issues/7321
test("dismiss mounted while the dialog is open replaces the hidden one", async () => {
  const dismissPopupButton = page.getByRole("button", {
    name: "Dismiss popup",
  });

  await page.getByRole("button", { name: "Activity" }).click();
  const dialog = page.getByRole("dialog", { name: "Activity" });
  await expect.element(dialog).toBeVisible();
  await expect.element(dismissPopupButton).toBeInTheDocument();

  await activate("Load entries");
  await expect
    .element(dialog.getByRole("button", { name: "Close" }))
    .toBeInTheDocument();
  await expect.element(dismissPopupButton).not.toBeInTheDocument();
});

// The other direction: a dialog that starts a task it can't cancel loses the
// dismiss control it had, and the fallback has to come back.
// https://github.com/ariakit/ariakit/issues/7321
test("dismiss unmounted while the dialog is open brings the hidden one back", async () => {
  const dismissPopupButton = page.getByRole("button", {
    name: "Dismiss popup",
  });

  await page.getByRole("button", { name: "Remove photo" }).click();
  const dialog = page.getByRole("dialog", { name: "Remove photo" });
  await expect.element(dialog).toBeVisible();
  await expect.element(dismissPopupButton).not.toBeInTheDocument();

  await activate("Remove");
  await expect
    .element(dialog.getByRole("button", { name: "Keep photo" }))
    .not.toBeInTheDocument();
  await expect.element(dismissPopupButton).toBeInTheDocument();
});

// The dismiss button sits outside the Shipping dialog. The nested dialog
// disables it while open and must return it to the accessibility tree on close.
// https://github.com/ariakit/ariakit/issues/7310
test("nested dialog disables the hidden dismiss and restores it", async () => {
  const shipping = page.getByRole("dialog", { name: "Shipping" });
  const address = page.getByRole("dialog", { name: "Edit address" });

  await page.getByRole("button", { name: "Shipping" }).click();
  await expect.element(shipping).toBeVisible();
  await expect.poll(isDismissExposed).toBe(true);

  await activate("Edit address");
  await expect.element(address).toBeVisible();
  await expect.poll(isDismissExposed).toBe(false);

  await activate("Save");
  await expect.element(address).not.toBeInTheDocument();
  await expect.poll(isDismissExposed).toBe(true);

  await activate("Dismiss popup");
  await expect.element(shipping).not.toBeInTheDocument();
});

// The gift note is modal, so the hidden dismiss button of the checkout must not
// stay operable next to it, also when React creates a new button while the gift
// note is open.
// https://github.com/ariakit/ariakit/issues/7775
test("later dialog disables the hidden dismiss of a dialog that moves out of a portal", async () => {
  const dismissPopupButton = page.getByRole("button", {
    name: "Dismiss popup",
  });
  const mountedDismissPopupButton = page.getByRole("button", {
    name: "Dismiss popup",
    includeHidden: true,
  });

  await page.getByRole("button", { name: "Checkout" }).click();
  await expect
    .element(page.getByRole("dialog", { name: "Checkout" }))
    .toBeVisible();
  await expect.element(dismissPopupButton).toBeInTheDocument();
  await expect.poll(isDismissExposed).toBe(true);

  await activate("Add gift note");
  await expect
    .element(page.getByRole("textbox", { name: "Note" }))
    .toHaveFocus();
  // The gift note disables the portal of the checkout, which has the button.
  await expect
    .poll(() => mountedDismissPopupButton.element().closest("[inert]"))
    .not.toBeNull();
  await expect.poll(isDismissExposed).toBe(false);
  const dismissInPortal = mountedDismissPopupButton.element();

  // The note has text, so the checkout moves out of its portal to the body, and
  // React creates a new hidden dismiss button there.
  await userEvent.keyboard("a");
  await expect.element(dismissInPortal).not.toBeInTheDocument();
  await expect.element(mountedDismissPopupButton).toHaveLength(1);
  await expect
    .poll(() => mountedDismissPopupButton.element().closest("[inert]"))
    .not.toBeNull();
  await expect.poll(isDismissExposed).toBe(false);

  // The gift note opened last, so Escape closes it, and the checkout must get
  // its dismiss button back. The checkout must not disable the gift note after
  // the move, or Escape doesn't close it.
  // https://github.com/ariakit/ariakit/issues/7774
  await userEvent.keyboard("{Escape}");
  await expect
    .element(
      page.getByRole("dialog", { name: "Gift note", includeHidden: true }),
    )
    .not.toBeInTheDocument();
  await expect
    .poll(() => dismissPopupButton.element().closest("[inert]"))
    .toBeNull();
  await expect.poll(isDismissExposed).toBe(true);
});

// The hidden dismiss button can also mount while the later dialog is open, when
// the earlier dialog keeps its element and loses its own dismiss button.
// https://github.com/ariakit/ariakit/issues/7775
// https://github.com/ariakit/ariakit/issues/7782
test("later dialog disables the hidden dismiss that mounts while it is open", async () => {
  const refundDialog = page.getByRole("dialog", { name: "Refund" });
  const mountedDismissPopupButton = page.getByRole("button", {
    name: "Dismiss popup",
    includeHidden: true,
  });

  await page.getByRole("button", { name: "Refund" }).click();
  await expect.element(refundDialog).toBeVisible();
  await expect
    .element(page.getByRole("button", { name: "Keep order" }))
    .toBeInTheDocument();
  await expect
    .element(page.getByRole("button", { name: "Dismiss popup" }))
    .not.toBeInTheDocument();

  await activate("Add reason");
  await expect
    .element(page.getByRole("textbox", { name: "Reason" }))
    .toHaveFocus();
  await expect.element(mountedDismissPopupButton).not.toBeInTheDocument();

  // The reason has text, so the refund loses its dismiss button and gets the
  // hidden one.
  await userEvent.keyboard("a");
  await expect.element(mountedDismissPopupButton).toHaveLength(1);
  await expect
    .poll(() => mountedDismissPopupButton.element().closest("[inert]"))
    .not.toBeNull();
  await expect.poll(isDismissExposed).toBe(false);

  // The reason opened last, so Escape closes it, and the refund must get its
  // dismiss button back.
  await userEvent.keyboard("{Escape}");
  await expect
    .element(page.getByRole("dialog", { name: "Reason" }))
    .not.toBeInTheDocument();
  await expect.poll(isDismissExposed).toBe(true);
  await activate("Dismiss popup");
  await expect.element(refundDialog).not.toBeInTheDocument();
});
