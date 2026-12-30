import { expect, test } from "vitest";
import { page } from "vitest/browser";

// https://github.com/ariakit/ariakit/issues/6337
test("measured and fixed renderers agree on offsets and total height", async () => {
  // Expected values follow the fixed-size formula:
  // `paddingStart + itemSize * index + gap * index`.
  await expect
    .element(page.getByRole("button", { name: "Measured 1" }))
    .toHaveStyle("top: 20px");
  await expect
    .element(page.getByRole("button", { name: "Measured 2" }))
    .toHaveStyle("top: 62px");
  await expect
    .element(page.getByRole("button", { name: "Fixed 1" }))
    .toHaveStyle("top: 20px");
  await expect
    .element(page.getByRole("button", { name: "Fixed 2" }))
    .toHaveStyle("top: 62px");

  await expect
    .element(page.getByCss("#measured-renderer"))
    .toHaveStyle("height: 366px");
  await expect
    .element(page.getByCss("#fixed-renderer"))
    .toHaveStyle("height: 366px");
});
