import { expect, test } from "vitest";
import { page } from "vitest/browser";
import { flushFrames } from "#app/test-utils/browser.ts";

// A named form can shadow the document’s activeElement property.

// https://github.com/ariakit/ariakit/issues/7225
test("restores dialog focus past a named activeElement form", async () => {
  const focusedElementStatus = page.getByRole("status", {
    name: "Focused element",
  });

  await page.getByRole("button", { name: "Edit report" }).click();
  await expect.element(focusedElementStatus).toHaveTextContent("Done");

  await page.getByRole("button", { name: "Done" }).click();

  await expect.element(focusedElementStatus).toHaveTextContent("Edit report");
});

// https://github.com/ariakit/ariakit/issues/7230
test("keeps escaped focus past a named activeElement form", async () => {
  const focusHistory = page.getByRole("status", {
    name: "Filter focus history",
  });
  await expect.element(focusHistory).toHaveTextContent("none");

  await page.getByRole("button", { name: "Filter reports" }).click();

  await expect.element(focusHistory).toHaveTextContent("query → help");
  // The escape must not have closed the dialog, or the queued auto-focus would
  // bail out on the closed store and pass without deciding anything.
  await expect
    .element(page.getByRole("dialog", { name: "Filter reports" }))
    .toBeVisible();
  // The dialog queues its own auto-focus after the element mounts, and there is
  // no positive state for focus not being pulled back once that microtask has
  // run.
  await flushFrames();
  await expect.element(focusHistory).toHaveTextContent("query → help");
});
