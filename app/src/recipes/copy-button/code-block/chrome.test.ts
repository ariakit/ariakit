import { expect } from "vitest";
import { page } from "vitest/browser";
import { getBox, hoverOver } from "#app/test-utils/browser/ariakit-ui.ts";
import { testClipboard } from "#app/test-utils/browser/clipboard.ts";

testClipboard(
  "copies the source and places the tooltip to the left",
  async ({ clipboard }) => {
    const copy = page.getByRole("button", { name: "Copy commands" });
    await hoverOver(copy);
    const tooltip = page.getByRole("tooltip", { name: "Copy commands" });
    await expect.element(tooltip).toBeVisible();
    const tooltipBox = getBox(tooltip);
    const copyBox = getBox(copy);
    // A tooltip above the button is wider than it, so only its end edge tells
    // the two placements apart.
    expect(
      tooltipBox && copyBox && tooltipBox.x + tooltipBox.width,
    ).toBeLessThanOrEqual(copyBox.x);
    await copy.click();
    await expect
      .element(page.getByRole("button", { name: "Copied" }))
      .toBeVisible();
    const copied = await clipboard.readText();
    expect(copied).toBe("pnpm add @ariakit/react\npnpm dev");
  },
);
