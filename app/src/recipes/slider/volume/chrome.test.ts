import { expect, test } from "vitest";
import { page, userEvent } from "vitest/browser";
import { movePointer } from "#app/test-utils/browser/pointer.ts";

test("mutes the sound and brings the last volume back", async () => {
  const slider = page.getByRole("slider", { name: "Volume" });
  const mute = page.getByRole("button", { name: "Mute" });
  slider.element().focus();
  await userEvent.keyboard("{ArrowLeft}");
  await expect.element(slider).toHaveValue("57");
  await mute.click();
  await expect.element(slider).toHaveValue("0");
  await expect.element(mute).toHaveAttribute("aria-pressed", "true");
  await mute.click();
  await expect.element(slider).toHaveValue("57");
  await expect.element(mute).toHaveAttribute("aria-pressed", "false");
});

test("brings the last volume back after the slider goes to zero", async () => {
  const slider = page.getByRole("slider", { name: "Volume" });
  const mute = page.getByRole("button", { name: "Mute" });
  slider.element().focus();
  await userEvent.keyboard("{Home}");
  await expect.element(mute).toHaveAttribute("aria-pressed", "true");
  await mute.click();
  await expect.element(slider).toHaveValue("58");
});

// The drag passes the small volumes before zero, also when a key goes down on
// the way.
test("brings back the volume before a drag to zero", async () => {
  const slider = page.getByRole("slider", { name: "Volume" });
  const box = slider.element().getBoundingClientRect();
  const y = box.y + box.height / 2;
  const from = { x: box.x + box.width * 0.58, y };
  const middle = { x: box.x + box.width * 0.3, y };
  const to = { x: box.x, y };
  await userEvent.pointer({ coords: from });
  await userEvent.pointer("[MouseLeft>]");
  await movePointer(from, middle, 10);
  await userEvent.keyboard("{Shift}");
  await movePointer(middle, to, 10);
  await userEvent.pointer("[/MouseLeft]");
  await expect.element(slider).toHaveValue("0");
  await page.getByRole("button", { name: "Mute" }).click();
  await expect.element(slider).toHaveValue("58");
});
