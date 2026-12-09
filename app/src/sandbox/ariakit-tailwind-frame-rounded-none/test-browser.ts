import { expect } from "@playwright/test";
import type { Locator } from "@playwright/test";
import { withFramework } from "#app/test-utils/preview.ts";

async function getButtonRadius(panel: Locator) {
  const button = panel.locator("[data-button]");
  await expect(button).toBeVisible();
  return button.evaluate((element) => {
    return getComputedStyle(element).borderTopLeftRadius;
  });
}

withFramework(import.meta.dirname, async ({ test }) => {
  test("rounds a frame with a radius utility where its concentric radius is 0", async ({
    q,
  }) => {
    // With a concentric radius of 0, the button keeps half the panel radius,
    // which is below the 12px that it declares.
    expect(await getButtonRadius(q.region("Rounded"))).toBe("8px");
  });

  // https://github.com/ariakit/ariakit/pull/8691#discussion_r4817642317
  test("keeps a frame square when ak-frame-rounded-none overrides its radius utility", async ({
    q,
  }) => {
    // The test viewport passes the sm breakpoint, so ak-frame-rounded-none
    // replaces the 12px radius. The radius that the button declares follows it.
    expect(
      await getButtonRadius(q.region("Square from sm over a radius utility")),
    ).toBe("0px");
    expect(
      await getButtonRadius(
        q.region("Square from sm over a radius and padding utility"),
      ),
    ).toBe("0px");
  });

  test("keeps the square corners of ak-frame-rounded-none for the frames inside", async ({
    q,
  }) => {
    // The button follows the square wrapper: the 0.125em minimum of a square
    // parent. Through a wrapper without a radius, it would keep half the panel
    // radius, 8px.
    expect(await getButtonRadius(q.region("Button in a square wrapper"))).toBe(
      "2px",
    );
  });
});
