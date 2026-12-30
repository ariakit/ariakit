import { expect, test } from "vitest";
import { page } from "vitest/browser";
import type { Locator } from "vitest/browser";

async function getButtonRadius(panel: Locator) {
  const button = panel.getByCss("[data-button]");
  await expect.element(button).toBeVisible();
  return getComputedStyle(button.element()).borderTopLeftRadius;
}

test("rounds a frame with a radius utility where its concentric radius is 0", async () => {
  // With a concentric radius of 0, the button keeps half the panel radius,
  // which is below the 12px that it declares.
  expect(
    await getButtonRadius(page.getByRole("region", { name: "Rounded" })),
  ).toBe("8px");
});

// https://github.com/ariakit/ariakit/pull/8691#discussion_r4817642317
test("keeps a frame square when ak-frame-rounded-none overrides its radius utility", async () => {
  // The test viewport passes the sm breakpoint, so ak-frame-rounded-none
  // replaces the 12px radius. The radius that the button declares follows it.
  expect(
    await getButtonRadius(
      page.getByRole("region", {
        name: "Square from sm over a radius utility",
      }),
    ),
  ).toBe("0px");
  expect(
    await getButtonRadius(
      page.getByRole("region", {
        name: "Square from sm over a radius and padding utility",
      }),
    ),
  ).toBe("0px");
});

test("keeps the square corners of ak-frame-rounded-none for the frames inside", async () => {
  // The button follows the square wrapper: the 0.125em minimum of a square
  // parent. Through a wrapper without a radius, it would keep half the panel
  // radius, 8px.
  expect(
    await getButtonRadius(
      page.getByRole("region", { name: "Button in a square wrapper" }),
    ),
  ).toBe("2px");
});
