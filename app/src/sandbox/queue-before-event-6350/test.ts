import { expect, test } from "vitest";
import { page } from "vitest/browser";

// https://github.com/ariakit/ariakit/issues/6350
test("canceling a queued callback keeps it from running on the next event", async () => {
  await page.getByRole("button", { name: "Show shortcuts" }).click();
  const hint = page.getByRole("region", { name: "Keyboard shortcuts" });
  await expect.element(hint).toBeVisible();

  await hint.hover();
  await expect.element(page.getByText("Status: pinned")).toBeVisible();

  await page.getByRole("button", { name: "New document" }).click();
  await expect
    .element(page.getByRole("region", { name: "Keyboard shortcuts" }))
    .toBeVisible();
  await expect.element(page.getByText("Status: pinned")).toBeVisible();
});
