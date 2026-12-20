import { expect, test } from "vitest";
import { page } from "vitest/browser";

// https://github.com/ariakit/ariakit/issues/6302
test("honors explicit toolbar separator orientation", async () => {
  await expect
    .element(page.getByRole("separator", { name: "Column divider" }))
    .toHaveAttribute("aria-orientation", "vertical");

  await expect
    .element(page.getByRole("separator", { name: "Row divider" }))
    .toHaveAttribute("aria-orientation", "horizontal");

  await expect
    .element(page.getByRole("separator", { name: "Plain divider" }))
    .toHaveAttribute("aria-orientation", "vertical");
});
