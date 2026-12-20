import { expect, test } from "vitest";
import { page, userEvent } from "vitest/browser";
import { flushFrames } from "#app/test-utils/browser.ts";
import { getBox, hoverOver } from "#app/test-utils/browser/ariakit-ui.ts";
import { movePointer } from "#app/test-utils/browser/pointer.ts";

test("names the icon button on hover and hides when the pointer leaves", async () => {
  const button = page.getByRole("button", { name: "Notifications" });
  await hoverOver(button);
  await expect
    .element(page.getByRole("tooltip", { name: "Notifications" }))
    .toBeVisible();
  await userEvent.pointer({ coords: { x: 0, y: 0 } });
  await expect
    .element(page.getByRole("tooltip", { name: "Notifications" }))
    .not.toBeInTheDocument();
});

test("keeps the tooltip open while the pointer moves over it", async () => {
  const button = page.getByRole("button", { name: "Notifications" });
  await hoverOver(button);
  const tooltip = page.getByRole("tooltip", { name: "Notifications" });
  await expect.element(tooltip).toBeVisible();
  const box = getBox(tooltip);
  const anchor = getBox(button);
  // Cross the gap between the button and the tooltip in steps, as a pointer
  // does.
  await movePointer(
    { x: anchor.x + anchor.width / 2, y: anchor.y + anchor.height / 2 },
    { x: box.x + box.width / 2, y: box.y + box.height / 2 },
    12,
  );
  // Ariakit hides a tooltip in a 0ms timer after a move outside of it. A
  // closing tooltip then stays displayed for its 250ms exit transition and for
  // its 250ms display transition after Ariakit hides it. The wait crosses the
  // frames of the timer and both transitions.
  await flushFrames();
  await new Promise((resolve) => setTimeout(resolve, 500));
  // A retrying assertion would also pass if the tooltip hid and showed again.
  expect(tooltip.element()).toBeVisible();
});

test("shows the tooltip on keyboard focus and hides it on Escape", async () => {
  await userEvent.tab();
  const button = page.getByRole("button", { name: "Notifications" });
  await expect.element(button).toHaveFocus();
  await expect
    .element(page.getByRole("tooltip", { name: "Notifications" }))
    .toBeVisible();
  await userEvent.keyboard("{Escape}");
  await expect
    .element(page.getByRole("tooltip", { name: "Notifications" }))
    .not.toBeInTheDocument();
  await expect.element(button).toHaveFocus();
});
