import { expect, test } from "vitest";
import { page, userEvent } from "vitest/browser";

// A form named activeElement shadows the focus getter on document.
// https://github.com/ariakit/ariakit/issues/7230
test("follows the selected tab with focus past a named activeElement form", async () => {
  const focusHistory = page.getByRole("status", { name: "Focus history" });
  await expect.element(focusHistory).toHaveTextContent("none");

  await page.getByRole("tab", { name: "Overview" }).click();
  await expect.element(focusHistory).toHaveTextContent("Overview");

  await userEvent.keyboard("3");

  await expect
    .element(page.getByRole("tab", { name: "Billing" }))
    .toHaveAttribute("aria-selected", "true");
  await expect.element(focusHistory).toHaveTextContent("Overview → Billing");
});
