import { expect, test } from "vitest";
import { page } from "vitest/browser";

test("matches exactly one layer band at lightness boundaries", async () => {
  const transparent = "rgba(0, 0, 0, 0)";

  await expect
    .poll(() =>
      getComputedStyle(
        page.getByText("Dark high candidate (layer lightness 0.275)").element(),
      ).getPropertyValue("background-color"),
    )
    .toBe(transparent);
  await expect
    .element(page.getByText("Dark low candidate (layer lightness 0.275)"))
    .toHaveStyle("background-color: rgb(0, 0, 0)");
  await expect
    .poll(() =>
      getComputedStyle(
        page
          .getByText("Light low candidate (layer lightness 0.8575)")
          .element(),
      ).getPropertyValue("background-color"),
    )
    .toBe(transparent);
  await expect
    .element(page.getByText("Light high candidate (layer lightness 0.8575)"))
    .toHaveStyle("background-color: rgb(0, 0, 0)");
});
