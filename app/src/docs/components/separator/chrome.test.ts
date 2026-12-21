import { expect, test } from "vitest";
import { page } from "vitest/browser";

test("render horizontal separator", async () => {
  expect(page.getByRole("separator").element().tagName).toBe("HR");
  await expect
    .element(page.getByRole("separator"))
    .toHaveAttribute("aria-orientation", "horizontal");
});
