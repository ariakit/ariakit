import { expect, test } from "vitest";
import { page } from "vitest/browser";

test("tracks the label across ID, name, and visibility changes", async () => {
  await page.getByRole("button", { name: "Playback settings" }).click();
  const settings = page.getByRole("main");
  const group = settings.getByRole("group");
  const label = settings.getByText("Playback", { exact: true });
  const toggle = settings.getByRole("button", { name: "Toggle name" });

  await expect.element(group).toHaveAccessibleName("Playback");
  await expect.element(label).toHaveAttribute("aria-hidden", "true");
  await expect
    .element(group)
    .toHaveAttribute("aria-labelledby", label.element().id);
  await settings.getByRole("button", { name: "Set label ID" }).click();
  await expect.element(label).toHaveAttribute("id", "playback");
  await expect.element(group).toHaveAttribute("aria-labelledby", "playback");

  await toggle.click();
  await expect.element(group).toHaveAccessibleName("Audio");
  await expect.element(group).not.toHaveAttribute("aria-labelledby");
  await toggle.click();
  await expect.element(group).toHaveAccessibleName("Playback");
  await settings.getByRole("button", { name: "Remove label" }).click();
  await expect.element(label).not.toBeInTheDocument();
  await expect.element(group).not.toHaveAttribute("aria-labelledby");
});
