import { expect, test } from "vitest";
import { page, userEvent, commands } from "vitest/browser";
import { countAnimations } from "#app/test-utils/browser/ariakit-ui.ts";

test("moves focus into the dialog and back to its disclosure on Escape", async () => {
  const disclosure = page.getByRole("button", { name: "View receipt" });
  await disclosure.click();
  const dialog = page.getByRole("dialog", { name: "Success" });
  await expect.element(dialog).toBeVisible();
  await expect
    .element(dialog.getByRole("button", { name: "OK" }))
    .toHaveFocus();
  // The dialog renders in a portal, outside its box.
  await expect
    .element(page.getByRole("article", { name: "Default" }).getByRole("dialog"))
    .toHaveLength(0);
  await userEvent.keyboard("{Escape}");
  await expect.element(dialog).not.toBeInTheDocument();
  await expect.element(disclosure).toHaveFocus();
});

test("closes the dialog from its dismiss", async () => {
  const disclosure = page.getByRole("button", { name: "Invite member" });
  await disclosure.click();
  const dialog = page.getByRole("dialog", { name: "Invite sent" });
  await expect.element(dialog).toBeVisible();
  await dialog.getByRole("button", { name: "Dismiss popup" }).click();
  await expect.element(dialog).not.toBeInTheDocument();
  await expect.element(disclosure).toHaveFocus();
});

test("submits the form and closes the dialog with the new name", async () => {
  const box = page.getByRole("article", { name: "Form" });
  await expect.element(box.getByText("Current name: Ariakit UI")).toBeVisible();
  await box.getByRole("button", { name: "Rename project" }).click();
  const dialog = page.getByRole("dialog", { name: "Rename project" });
  const field = dialog.getByRole("textbox", { name: "Project name" });
  await expect.element(field).toHaveFocus();
  await field.fill("Ariakit Docs");
  await dialog.getByRole("button", { name: "Save" }).click();
  await expect.element(dialog).not.toBeInTheDocument();
  await expect
    .element(box.getByText("Current name: Ariakit Docs"))
    .toBeVisible();
  await expect
    .element(box.getByRole("button", { name: "Rename project" }))
    .toHaveFocus();
});

test("keeps the saved name when the form is canceled", async () => {
  const box = page.getByRole("article", { name: "Form" });
  await box.getByRole("button", { name: "Rename project" }).click();
  const dialog = page.getByRole("dialog", { name: "Rename project" });
  await dialog.getByRole("textbox", { name: "Project name" }).fill("Discarded");
  await dialog.getByRole("button", { name: "Cancel" }).click();
  await expect.element(dialog).not.toBeInTheDocument();
  await expect.element(box.getByText("Current name: Ariakit UI")).toBeVisible();
  // The dialog unmounts on close, so the field starts from the saved name.
  await box.getByRole("button", { name: "Rename project" }).click();
  await expect
    .element(dialog.getByRole("textbox", { name: "Project name" }))
    .toHaveValue("Ariakit UI");
});

// The body holds only text, so it's the first tab stop, and people can read it
// with the keyboard before the action.
test("focuses a long body before the action without scrolling the body", async () => {
  await page.getByRole("button", { name: "Terms of service" }).click();
  const dialog = page.getByRole("dialog", { name: "Terms of service" });
  const body = dialog.getByRole("group", { name: "Terms of service" });
  await expect.element(body).toHaveFocus();
  expect(body.element().scrollTop).toBe(0);
  await userEvent.tab();
  await expect
    .element(dialog.getByRole("button", { name: "Agree" }))
    .toHaveFocus();
  expect(body.element().scrollTop).toBe(0);
});

test("closes the nested dialog first on Escape", async () => {
  const disclosure = page.getByRole("button", { name: "Project settings" });
  await disclosure.click();
  const outer = page.getByRole("dialog", { name: "Project settings" });
  await expect.element(outer).toBeVisible();
  const innerDisclosure = outer.getByRole("button", { name: "Delete project" });
  await innerDisclosure.click();
  const inner = page.getByRole("dialog", { name: "Delete project?" });
  await expect.element(inner).toBeVisible();
  await expect
    .element(inner.getByRole("button", { name: "Cancel" }))
    .toHaveFocus();

  await userEvent.keyboard("{Escape}");
  await expect.element(inner).not.toBeInTheDocument();
  await expect.element(outer).toBeVisible();
  await expect.element(innerDisclosure).toHaveFocus();

  await userEvent.keyboard("{Escape}");
  await expect.element(outer).not.toBeInTheDocument();
  await expect.element(disclosure).toHaveFocus();
});

// The entry transitions run for a few hundred milliseconds from the frame that
// shows the dialog, so a regression is still running when the visibility
// assertion passes.
test("runs no dialog or backdrop animation when the user prefers reduced motion", async () => {
  await commands.emulateMedia({ reducedMotion: "reduce" });
  await page.getByRole("button", { name: "View receipt" }).click();
  const dialog = page.getByRole("dialog", { name: "Success" });
  await expect.element(dialog).toBeVisible();
  expect(countAnimations(dialog, true)).toBe(0);
});

// https://github.com/ariakit/ariakit/pull/7465#discussion_r3992662589
test("names an icon-only dismiss whose label prop is undefined", async () => {
  await page.getByRole("button", { name: "View messages" }).click();
  const dialog = page.getByRole("dialog", { name: "Messages" });
  await expect.element(dialog).toBeVisible();
  await dialog.getByRole("button", { name: "Dismiss popup" }).click();
  await expect.element(dialog).not.toBeInTheDocument();
});

// https://github.com/ariakit/ariakit/issues/8361
test("names an icon-only dismiss whose children are empty", async () => {
  await page.getByRole("button", { name: "View reminders" }).click();
  const dialog = page.getByRole("dialog", { name: "Reminders" });
  await expect.element(dialog).toBeVisible();
  const dismiss = dialog.getByRole("button", { name: "Dismiss popup" });
  // The icon is hidden from the accessibility tree.
  await expect.element(dismiss.getByCss("svg")).toBeVisible();
  await dismiss.click();
  await expect.element(dialog).not.toBeInTheDocument();
});
