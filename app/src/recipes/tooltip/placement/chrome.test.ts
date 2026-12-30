import { expect, test } from "vitest";
import { page } from "vitest/browser";
import { getBox, hoverOver } from "#app/test-utils/browser/ariakit-ui.ts";

type Side = "top" | "right" | "bottom" | "left";

const sides: Side[] = ["top", "right", "bottom", "left"];

for (const side of sides) {
  test(`shows the tooltip on the ${side}`, async () => {
    const label = `${side[0]?.toUpperCase()}${side.slice(1)}`;
    const button = page.getByRole("button", { name: label });
    await hoverOver(button);
    const tooltip = page.getByRole("tooltip", { name: `On the ${side}` });
    await expect.element(tooltip).toBeVisible();
    await expect
      .poll(() => {
        const anchor = getBox(button);
        const box = getBox(tooltip);
        const positions: Record<Side, boolean> = {
          top: box.bottom <= anchor.top,
          right: box.left >= anchor.right,
          bottom: box.top >= anchor.bottom,
          left: box.right <= anchor.left,
        };
        return positions[side];
      })
      .toBe(true);
  });
}

test("flips the tooltip when its side has no room", async () => {
  // At this width, the Left button touches the left edge of the viewport.
  await page.viewport(320, 600);
  const button = page.getByRole("button", { name: "Left" });
  await hoverOver(button);
  const tooltip = page.getByRole("tooltip", { name: "On the left" });
  await expect.element(tooltip).toBeVisible();
  await expect
    .poll(() => {
      const anchor = getBox(button);
      const box = getBox(tooltip);
      return box.left >= anchor.right;
    })
    .toBe(true);
});
