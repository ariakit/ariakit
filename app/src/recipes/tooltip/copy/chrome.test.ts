import { expect } from "vitest";
import { page } from "vitest/browser";
import { hoverOver } from "#app/test-utils/browser/ariakit-ui.ts";
import { testClipboard } from "#app/test-utils/browser/clipboard.ts";

testClipboard(
  "confirms the copy in the tooltip and in the name of the button",
  async ({ clipboard }) => {
    const copy = page.getByRole("button", { name: "Copy link" });
    await hoverOver(copy);
    await expect
      .element(page.getByRole("tooltip", { name: "Copy link" }))
      .toBeVisible();
    const button = copy.element();
    await copy.click();
    await expect.element(button).toHaveAccessibleName("Copied");
    // The tooltip stays open and changes its text.
    await expect
      .element(page.getByRole("tooltip", { name: "Copied" }))
      .toBeVisible();
    await expect
      .element(page.getByRole("button", { name: "Copied" }))
      .toBeVisible();
    const copied = await clipboard.readText();
    expect(copied).toBe(
      (
        page
          .getByRole("textbox", { name: "Invite link" })
          .element() as HTMLInputElement
      ).value,
    );
    // The feedback ends after two seconds.
    await expect
      .element(page.getByRole("tooltip", { name: "Copy link" }), {
        timeout: 4000,
      })
      .toBeVisible();
    await expect.element(copy).toBeVisible();
  },
);
