import { expect, test } from "vitest";
import { page, userEvent } from "vitest/browser";

// Gaining or losing the backdrop must only mount or unmount the backdrop.
// https://github.com/ariakit/ariakit/issues/7335
test("backdrop toggle keeps the contents of a modal dialog", async () => {
  const input = page.getByRole("textbox", { name: "Message" });
  const addAttachmentButton = page.getByRole("button", {
    name: "Add attachment",
  });
  const backdrop = page.getByRole("presentation");
  const checkbox = page.getByRole("checkbox", { name: "Dim the background" });

  await page.getByRole("button", { name: "Compose" }).click();
  const dialog = page.getByRole("dialog", { name: "Compose" });
  await expect.element(dialog).toBeVisible();
  const initialDialog = dialog.element();
  await userEvent.type(input, "Ship it");
  await addAttachmentButton.click();
  await addAttachmentButton.click();
  await expect
    .element(page.getByRole("status"))
    .toMatchTextContent("Attachments: 2");
  await expect.element(backdrop).toBeVisible();

  await checkbox.click();
  // Role queries skip elements hidden from the accessibility tree, so this
  // asserts that no backdrop is shown, not that no element is mounted.
  await expect.element(backdrop).not.toBeInTheDocument();
  // Guards the selector below against a missing id.
  expect(initialDialog.id).toBeTruthy();
  // Losing the backdrop has to unmount it, not just hide it. This passes before
  // the fix too, and rules out the userland workaround's shape, which keeps a
  // hidden backdrop mounted.
  expect(
    document.querySelectorAll(`[data-backdrop="${initialDialog.id}"]`),
  ).toHaveLength(0);
  await expect.element(input).toHaveValue("Ship it");
  await expect
    .element(page.getByRole("status"))
    .toMatchTextContent("Attachments: 2");
  expect(dialog.element()).toBe(initialDialog);

  await checkbox.click();
  await expect.element(backdrop).toBeVisible();
  await expect.element(input).toHaveValue("Ship it");
  await expect
    .element(page.getByRole("status"))
    .toMatchTextContent("Attachments: 2");
  expect(dialog.element()).toBe(initialDialog);
});

// Keeps the backdrop truthy, so this passes before the fix too: it's the
// control that separates the falsy/truthy boundary from an ordinary re-render.
// https://github.com/ariakit/ariakit/issues/7335
test("changing the backdrop's appearance keeps the contents", async () => {
  const input = page.getByRole("textbox", { name: "Message" });

  await page.getByRole("button", { name: "Compose" }).click();
  const dialog = page.getByRole("dialog", { name: "Compose" });
  await expect.element(dialog).toBeVisible();
  const initialDialog = dialog.element();
  await userEvent.type(input, "Ship it");
  await page.getByRole("button", { name: "Add attachment" }).click();
  await expect
    .element(page.getByRole("presentation"))
    .not.toHaveClass("backdrop-high");

  await page.getByRole("checkbox", { name: "High contrast backdrop" }).click();
  await expect
    .element(page.getByRole("presentation"))
    .toHaveClass("backdrop-high");
  await expect.element(input).toHaveValue("Ship it");
  await expect
    .element(page.getByRole("status"))
    .toMatchTextContent("Attachments: 1");
  expect(dialog.element()).toBe(initialDialog);
});

// The same toggle on an inline, non-modal dialog.
// https://github.com/ariakit/ariakit/issues/7335
test("backdrop toggle keeps the contents of an inline dialog", async () => {
  const input = page.getByRole("textbox", { name: "Note" });
  const backdrop = page.getByRole("presentation");
  const checkbox = page.getByRole("checkbox", { name: "Dim the background" });

  await page.getByRole("button", { name: "Quick note" }).click();
  const dialog = page.getByRole("dialog", { name: "Quick note" });
  await expect.element(dialog).toBeVisible();
  const initialDialog = dialog.element();
  await userEvent.type(input, "Buy milk");
  await page.getByRole("button", { name: "Add attachment" }).click();
  await expect
    .element(page.getByRole("status"))
    .toMatchTextContent("Attachments: 1");
  await expect.element(backdrop).toBeVisible();

  await checkbox.click();
  await expect.element(backdrop).not.toBeInTheDocument();
  await expect.element(input).toHaveValue("Buy milk");
  await expect
    .element(page.getByRole("status"))
    .toMatchTextContent("Attachments: 1");
  expect(dialog.element()).toBe(initialDialog);

  await checkbox.click();
  await expect.element(backdrop).toBeVisible();
  await expect.element(input).toHaveValue("Buy milk");
  await expect
    .element(page.getByRole("status"))
    .toMatchTextContent("Attachments: 1");
  expect(dialog.element()).toBe(initialDialog);
});
