import { expect, test } from "vitest";
import { page } from "vitest/browser";

const transitionTimeout = 500;

// https://github.com/ariakit/ariakit/issues/4115
test("reports animating while opening and closing", async () => {
  await expect
    .element(page.getByText("Content"))
    .not.toHaveAttribute("data-animating");

  await page.getByRole("button", { name: "Toggle" }).click();
  await expect
    .element(page.getByText("Content"))
    .toHaveAttribute("data-animating");
  await expect
    .element(page.getByText("Content"), { timeout: transitionTimeout })
    .not.toHaveAttribute("data-animating");

  await page.getByRole("button", { name: "Toggle" }).click();
  await expect
    .element(page.getByText("Content"))
    .toHaveAttribute("data-animating");
  await expect
    .element(page.getByText("Content"), { timeout: transitionTimeout })
    .not.toHaveAttribute("data-animating");
});
