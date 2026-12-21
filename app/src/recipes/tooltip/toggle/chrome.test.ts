import { expect, test } from "vitest";
import { page } from "vitest/browser";
import { hoverOver } from "#app/test-utils/browser/ariakit-ui.ts";

test("names the action in the tooltip and keeps the button name", async () => {
  const mute = page.getByRole("button", { name: "Mute" });
  await expect.element(mute).toHaveAttribute("aria-pressed", "false");
  await hoverOver(mute);
  await expect
    .element(page.getByRole("tooltip", { name: "Mute" }))
    .toBeVisible();
  await mute.click();
  await expect.element(mute).toHaveAttribute("aria-pressed", "true");
  await expect
    .element(page.getByRole("tooltip", { name: "Unmute" }))
    .toBeVisible();
  await mute.click();
  await expect.element(mute).toHaveAttribute("aria-pressed", "false");
  await expect
    .element(page.getByRole("tooltip", { name: "Mute" }))
    .toBeVisible();
});
