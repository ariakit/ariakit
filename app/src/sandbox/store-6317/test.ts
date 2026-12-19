import { expect, test } from "vitest";
import { page } from "vitest/browser";

// Reproduces https://github.com/ariakit/ariakit/issues/6317
test("notifies an all-keys listener subscribed during a keyed dispatch", async () => {
  await expect.element(page.getByText("No activity yet")).toBeVisible();

  await page.getByRole("button", { name: "Like (0)" }).click();

  await expect
    .element(page.getByRole("button", { name: "Like (1)" }))
    .toBeVisible();
  await expect.element(page.getByText("0 -> 1")).toBeVisible();
});
