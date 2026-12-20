import { expect, test } from "vitest";
import { page } from "vitest/browser";

// Outside any ak-layer, an outline inside another outline reads the quantized
// canvas lightness that the outer outline provides. Firefox and Safari match
// style() without a value on a registered property at its initial value, so
// only a query on the layer context id finds the missing layer there.
// https://github.com/ariakit/ariakit/pull/8861#discussion_r4937351264
test("an outline inside another outline pushes away from the canvas", async () => {
  const frame = page.frameLocator(
    page.getByCss("iframe[title='Page without layers']"),
  );
  const plan = frame
    .getByCss("body")
    .getByRole("region", { name: "Selected plan" });
  // The white canvas of the light scheme quantizes to a lightness of 1, which
  // pushes the outline to a lightness of 0.5.
  await expect
    .poll(() =>
      getComputedStyle(
        plan.getByRole("button", { name: "Change plan" }).element(),
      ).getPropertyValue("outline-color"),
    )
    .toMatch(/^oklch\(0\.5 /);
});
