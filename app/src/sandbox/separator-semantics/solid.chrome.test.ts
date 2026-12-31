import { expect, test } from "vitest";
import { page } from "vitest/browser";

test("updates only the ARIA orientation when the layout changes", async () => {
  const separator = page.getByRole("separator");
  const toggle = page.getByRole("button", { name: "Switch layout" });
  await toggle.click();
  await expect
    .element(separator)
    .toHaveAttribute("aria-orientation", "vertical");
  await expect.element(separator).not.toHaveAttribute("orientation");
  await toggle.click();
  await expect
    .element(separator)
    .toHaveAttribute("aria-orientation", "horizontal");
});
