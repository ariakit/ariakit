import { expect, test } from "vitest";
import { page, userEvent } from "vitest/browser";

// https://github.com/ariakit/ariakit/issues/6311
test("focuses the input and stays responsive when clicking non-focusable content inside a display:contents wrapper", async () => {
  // Clicking the non-focusable label used to freeze the page: TagControl's
  // mousedown handler calls getClosestFocusable, which spun forever on the
  // display: contents wrapper that matches the focusable selector but fails
  // isFocusable. A frozen renderer makes this click time out.
  await page.getByText("Frontend:").click();

  // Focus moves to the tag input (TagControl's documented mousedown behavior).
  await expect
    .element(page.getByRole("textbox", { name: "New tag" }))
    .toHaveFocus();

  // The page is still responsive: a new tag can be added through the input.
  await userEvent.keyboard("TypeScript,");
  await expect
    .element(page.getByText("Tags: JavaScript, React, TypeScript"))
    .toBeVisible();
});
