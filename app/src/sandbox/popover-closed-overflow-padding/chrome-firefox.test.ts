import { expect, test } from "vitest";
import { page } from "vitest/browser";

// The public variable belongs on the wrapper before the popover first opens.
test("exposes the overflow padding variable on a closed popover", async () => {
  await expect
    .element(page.getByRole("button", { name: "Closed popover" }))
    .toBeVisible();
  const popover = page.getByCss(".closed-popover");
  await expect.element(popover).not.toBeVisible();
  const wrapper = popover.element().parentElement;
  if (!wrapper) throw new Error("Missing popover wrapper.");
  await expect
    .poll(() =>
      getComputedStyle(wrapper).getPropertyValue("--popover-overflow-padding"),
    )
    .toBe("24px");
});
