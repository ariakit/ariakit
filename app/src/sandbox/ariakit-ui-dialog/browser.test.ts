import { expect, test } from "vitest";
import { page, userEvent } from "vitest/browser";
import { trackOpeningFocusMotion } from "#app/test-utils/browser/popover.ts";

// The dialog scales in from slightly smaller. With an overshoot, it went past
// its size and back after it looked open, which moved the focus ring of the
// field by about a pixel.
test("keeps the focused field still once the dialog is opaque", async () => {
  const dialog = page.getByRole("dialog", { name: "Rename project" });
  let driftAfterOpaque = Number.NaN;
  // A busy runner can draw no frame while the dialog fades in, so no sample
  // covers the opening. Escape then closes it, and it opens again.
  await expect
    .poll(
      async () => {
        if (dialog.query()) {
          await userEvent.keyboard("{Escape}");
          await expect.element(dialog).not.toBeInTheDocument();
        }
        const motion = trackOpeningFocusMotion();
        // An attempt can fail before it reads the motion, which then has no
        // reader. The read below still gets the error.
        motion.catch(() => {});
        await page
          .getByRole("article", { name: "Form" })
          .getByRole("button", { name: "Rename project" })
          .click();
        await expect
          .element(dialog.getByRole("textbox", { name: "Project name" }))
          .toHaveFocus();
        const result = await motion;
        driftAfterOpaque = result.driftAfterOpaque;
        return result.faded;
      },
      { timeout: 5000 },
    )
    .toBe(true);
  expect(driftAfterOpaque).toBeLessThan(0.25);
});
