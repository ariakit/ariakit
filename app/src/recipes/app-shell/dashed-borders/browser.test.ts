import { expect, test } from "vitest";
import { page } from "vitest/browser";
import { getBox } from "#app/test-utils/browser/ariakit-ui.ts";

test("keeps the current step of the trail in a narrow header", async () => {
  await page.viewport(320, 600);
  const trail = page.getByRole("navigation", { name: "Breadcrumb" });
  const current = trail.getByCss("[aria-current]");
  expect(getBox(current).right).toBeLessThanOrEqual(getBox(trail).right);
});
