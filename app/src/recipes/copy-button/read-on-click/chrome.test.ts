import { expect } from "vitest";
import { page, userEvent } from "vitest/browser";
import { testClipboard } from "#app/test-utils/browser/clipboard.ts";

testClipboard(
  "copies the text at the moment of each click",
  async ({ clipboard }) => {
    const readClipboard = () => clipboard.readText();
    const note = page.getByRole("textbox", { name: "Release note" });
    const field = note.element();
    if (!(field instanceof HTMLTextAreaElement))
      throw new Error("Missing release note");
    field.focus();
    field.setSelectionRange(field.value.length, field.value.length);
    await userEvent.keyboard(" Added the copy button.");
    await page.getByRole("button", { name: "Copy note" }).click();
    await expect
      .element(page.getByRole("button", { name: "Copied" }))
      .toBeVisible();
    expect(await readClipboard()).toBe(
      "Fixed the focus order of the settings dialog. Added the copy button.",
    );
    await note.fill("Edited the copy button.");
    // The first copy may still show its feedback, so the button has either name
    // and only the clipboard shows that the second copy finished.
    await page.getByRole("button", { name: /^(Copy note|Copied)$/ }).click();
    await expect.poll(readClipboard).toBe("Edited the copy button.");
  },
);
