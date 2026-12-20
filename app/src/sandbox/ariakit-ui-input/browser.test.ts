import { expect, test } from "vitest";
import { page, userEvent } from "vitest/browser";
import { getBox } from "#app/test-utils/browser/ariakit-ui.ts";

for (const clickCount of [2, 3]) {
  // https://github.com/ariakit/ariakit/pull/7491#discussion_r4001553443
  test(`preserves group prefix selection from ${clickCount} clicks`, async () => {
    const prefix = page.getByText("https://", { exact: true });
    const field = page.getByRole("textbox", { name: "Share link" });
    await prefix.click({ clickCount, position: { x: 10, y: 10 } });
    await expect
      .poll(() => getSelection()?.toString().trim())
      .toBe(clickCount === 2 ? "https" : "https://");
    await expect.element(field).not.toHaveFocus();
    await prefix.click();
    await expect.element(field).toHaveFocus();
  });
}

// https://github.com/ariakit/ariakit/pull/7491#discussion_r4001553443
test("preserves text selected by dragging across a group prefix", async () => {
  const prefix = page.getByText("https://", { exact: true });
  const field = page.getByRole("textbox", { name: "Share link" });
  // Keep the drag away from viewport edges that trigger selection scrolling.
  prefix.element().scrollIntoView({ block: "center" });
  const box = getBox(prefix);
  const y = box.top + box.height / 2;
  await userEvent.pointer({
    coords: { x: box.left + 1, y },
    keys: "[MouseLeft>]",
  });
  // Move through each character before the pointer leaves the prefix.
  const steps = 12;
  await userEvent.pointer(
    Array.from({ length: steps }, (_, index) => ({
      coords: { x: box.left + 1 + ((box.width - 2) * (index + 1)) / steps, y },
    })),
  );
  await expect.poll(() => getSelection()?.toString()).toBe("https://");
  await userEvent.pointer("[/MouseLeft]");
  await expect.poll(() => getSelection()?.toString()).toBe("https://");
  await expect.element(field).not.toHaveFocus();
  await prefix.click();
  await expect.element(field).toHaveFocus();
});
