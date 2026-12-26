import { expect, test } from "vitest";
import { page } from "vitest/browser";
import { getBox } from "#app/test-utils/browser/ariakit-ui.ts";

test("fits the whole code block in the area", async () => {
  const code = page.getByRole("region", { name: "server.ts" });
  await expect.element(code).toBeVisible();
  const area = page.getByCss("[data-scroller-overflow='y']");
  const block = code.element().closest(".ui-code-block");
  if (!block) throw new Error("Missing code block");
  // The code scrolls inside the block.
  expect(code.element().scrollHeight).toBeGreaterThan(
    code.element().clientHeight,
  );
  expect(block.getBoundingClientRect().height).toBeLessThan(
    getBox(area).height,
  );
});
