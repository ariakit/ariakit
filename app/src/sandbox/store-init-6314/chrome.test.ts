import { expect, test } from "vitest";
import { page, userEvent } from "vitest/browser";

// https://github.com/ariakit/ariakit/issues/6314
test("keeps sibling setup teardowns active after a stale init disposer runs", async () => {
  await userEvent.keyboard("a");
  await userEvent.keyboard("b");
  await expect.element(page.getByText("A count: 1")).toBeVisible();
  await expect.element(page.getByText("B count: 1")).toBeVisible();

  await page.getByRole("button", { name: "Stop hotkey A" }).click();
  await expect.element(page.getByText("A active: no")).toBeVisible();

  await userEvent.keyboard("a");
  await expect.element(page.getByText("A count: 1")).toBeVisible();

  await userEvent.keyboard("b");
  await expect.element(page.getByText("B count: 2")).toBeVisible();

  await page.getByRole("button", { name: "Hide panel A" }).click();
  await expect.element(page.getByText("A count:")).not.toBeInTheDocument();

  await userEvent.keyboard("b");
  await expect.element(page.getByText("B count: 3")).toBeVisible();
});
