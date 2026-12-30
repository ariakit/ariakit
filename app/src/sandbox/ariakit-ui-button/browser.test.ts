import { expect, test } from "vitest";
import { page } from "vitest/browser";
import { getCapsOffset } from "#app/test-utils/browser/ariakit-ui.ts";

// Each engine rounds the half-leading of a line box its own way, so the badge
// text centers only once its box is trimmed to the capitals.
// https://github.com/ariakit/ariakit/issues/7588
test("centers the badge text in its slot", async () => {
  const text = page
    .getByRole("article", { name: "Count badge" })
    .getByText("12");
  await expect.element(text).toBeVisible();
  expect(getCapsOffset(text)).toBeCloseTo(0, 1);
});
