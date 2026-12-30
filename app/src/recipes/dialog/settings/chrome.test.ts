import { expect, test } from "vitest";
import { page, userEvent } from "vitest/browser";
import { countAnimations, getBox } from "#app/test-utils/browser/ariakit-ui.ts";

test("moves between sections and saves", async () => {
  const disclosure = page.getByRole("button", { name: "Open settings" });
  await disclosure.click();
  const dialog = page.getByRole("dialog", { name: "Settings" });
  await expect
    .element(dialog.getByRole("group", { name: "Workspace" }))
    .toBeInTheDocument();
  await expect
    .element(dialog.getByRole("group", { name: "Account" }))
    .toBeInTheDocument();
  await expect
    .element(dialog.getByRole("heading", { name: "General" }))
    .toBeVisible();
  await dialog.getByRole("link", { name: "Members" }).click();
  await expect
    .element(dialog.getByRole("heading", { name: "Members" }))
    .toBeVisible();
  await expect
    .element(dialog.getByRole("link", { name: "Members" }))
    .toHaveAttribute("aria-current", "page");
  await dialog.getByRole("button", { name: "Save changes" }).click();
  await expect.element(dialog).not.toBeInTheDocument();
  await expect
    .element(page.getByRole("status"))
    .toHaveTextContent("Settings saved");
  await expect.element(disclosure).toHaveFocus();
});

// The header of main sits on the shell inset, so the close button is as far
// from the end edge as from the top edge of the header.
test("keeps the close button on the corner inset", async () => {
  await page.getByRole("button", { name: "Open settings" }).click();
  const dialog = page.getByRole("dialog", { name: "Settings" });
  const dismiss = dialog.getByRole("button", { name: "Dismiss popup" });
  await expect.element(dismiss).toBeVisible();
  await expect
    .poll(() => {
      const dialogBox = getBox(dialog);
      const dismissBox = getBox(dismiss);

      const end = dialogBox.right - dismissBox.right;
      const top = dismissBox.y - dialogBox.y;
      return Math.abs(end - top) <= 2;
    })
    .toBe(true);
});

// The sidebar fits the scroll area of the dialog, not the window, so it has
// room to stick while main scrolls.
test("keeps the sidebar in place when main scrolls", async () => {
  await page.getByRole("button", { name: "Open settings" }).click();
  const dialog = page.getByRole("dialog", { name: "Settings" });
  const nav = dialog.getByRole("navigation", { name: "Sections" });
  const field = dialog.getByRole("textbox", { name: "Workspace name" });
  // The dialog scales in, so the boxes move until it ends.
  await expect.poll(() => countAnimations(dialog)).toBe(0);
  const navBox = getBox(nav);
  const fieldBox = getBox(field);
  await field.wheel({ delta: { y: 400 } });
  await expect.poll(() => getBox(field).y).toBeLessThan(fieldBox.y - 40);
  expect(getBox(nav).y).toBeCloseTo(navBox.y, 0);
});

test("closes on Escape without saving", async () => {
  const disclosure = page.getByRole("button", { name: "Open settings" });
  await disclosure.click();
  const dialog = page.getByRole("dialog", { name: "Settings" });
  await userEvent.keyboard("{Escape}");
  await expect.element(dialog).not.toBeInTheDocument();
  await expect.element(page.getByRole("status")).toBeEmptyDOMElement();
  await expect.element(disclosure).toHaveFocus();
});
