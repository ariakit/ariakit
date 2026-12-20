import { expect, test } from "vitest";
import { page } from "vitest/browser";

// `Dialog` keeps its element mounted while closed, and the `isSafariBrowser`
// effect that tracks the last mousedown resolves the document at mount, so
// Safari reaches the realm helpers before the dialog is ever opened.

// https://github.com/ariakit/ariakit/issues/7201
test("opens a form dialog whose control is named self", async () => {
  await page.getByRole("button", { name: "Add coverage" }).click();
  await expect
    .element(page.getByRole("dialog", { name: "Add coverage" }))
    .toBeVisible();
});

// https://github.com/ariakit/ariakit/issues/7201
//
// A second control named `document` makes the form answer the document lookup
// with that control instead of leaving it unanswered, which fails inside the
// same helpers for a different reason.
test("opens a form dialog whose controls are named self and document", async () => {
  const addCoverageWithProofButton = page.getByRole("button", {
    name: "Add coverage with proof",
  });

  await addCoverageWithProofButton.click();
  await expect
    .element(page.getByRole("dialog", { name: "Add coverage with proof" }))
    .toBeVisible();

  await page.getByRole("button", { name: "Cancel" }).click();
  await expect.element(addCoverageWithProofButton).toHaveFocus();
});
