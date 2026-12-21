import { expect, test } from "vitest";
import { page, userEvent } from "vitest/browser";
import { hoverOver } from "#app/test-utils/browser/ariakit-ui.ts";
import { tooltips } from "./tooltips.test-helper.ts";

test("shows a tooltip for each button", async () => {
  for (const { button, text } of tooltips) {
    const anchor = page.getByRole("button", { name: button });
    await hoverOver(anchor);
    await expect
      .element(page.getByRole("tooltip", { name: text }))
      .toBeVisible();
  }
});

test("shows a tooltip for each button on keyboard focus", async () => {
  for (const { text } of tooltips) {
    await userEvent.tab();
    await expect
      .element(page.getByRole("tooltip", { name: text }))
      .toBeVisible();
  }
});
