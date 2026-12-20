import { expect, test } from "vitest";
import { page } from "vitest/browser";

test("dialog opens when render prop has onClick={undefined}", async () => {
  // When DialogDisclosure uses render={<Button onClick={undefined}>},
  // mergeProps should preserve the internal onClick handler instead of
  // overwriting it with undefined. See
  // https://github.com/ariakit/ariakit/issues/5224
  await page.getByRole("button", { name: "Open dialog" }).click();
  await expect.element(page.getByRole("dialog")).toBeVisible();
});

test("className does not include falsy values from render prop", async () => {
  // When Button has className="base" and render={<a className={undefined}>},
  // mergeProps should produce "base" instead of "base undefined". See
  // https://github.com/ariakit/ariakit/issues/5224
  const el = page.getByText("Check className");
  await expect.element(el).toHaveAttribute("class", "base");
});
