import { expect, test } from "vitest";
import { page } from "vitest/browser";
import type { Locator } from "vitest/browser";

async function getNestedRadius(card: Locator) {
  const nested = card.getByCss(".ak-frame");
  await expect.element(nested).toBeVisible();
  return getComputedStyle(nested.element()).borderRadius;
}

test("scales the minimum nested radius with the font size", async () => {
  // The minimum radius is 0.125em of the nested frame's own font size.
  expect(
    await getNestedRadius(
      page.getByRole("region", { name: "Card with 16px text" }),
    ),
  ).toBe("2px");
  expect(
    await getNestedRadius(
      page.getByRole("region", { name: "Card with 8px text" }),
    ),
  ).toBe("1px");
});
