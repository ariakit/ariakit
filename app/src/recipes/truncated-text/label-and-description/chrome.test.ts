import { expect, test } from "vitest";
import { page, userEvent } from "vitest/browser";
import { flushFrames } from "#app/test-utils/browser.ts";

test("shows both texts while either one is cut off", async () => {
  await userEvent.tab();
  await expect
    .element(page.getByRole("button", { name: /^Q3 report\.pdf/ }))
    .toHaveFocus();
  // Keyboard focus shows a tooltip in the commit after the focus, and no state
  // tracks a tooltip that stays closed, so cross the frames that would render
  // it.
  await flushFrames();
  await expect.element(page.getByRole("tooltip")).toHaveLength(0);
  // The label is cut off.
  await userEvent.tab();
  await expect
    .element(
      page.getByRole("tooltip", {
        name: /^Revenue forecast .+ Edited yesterday$/,
      }),
    )
    .toBeVisible();
  // Only the description is cut off.
  await userEvent.tab();
  await expect
    .element(
      page.getByRole("tooltip", {
        name: /^Interview notes\.md .+ Lisbon office$/,
      }),
    )
    .toBeVisible();
});
