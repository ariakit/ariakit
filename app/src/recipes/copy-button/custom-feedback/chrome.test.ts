import { expect, test } from "vitest";
import { page } from "vitest/browser";
import {
  denyClipboardWrite,
  testClipboard,
} from "#app/test-utils/browser/clipboard.ts";

test("shows the custom text of a failed copy in the label", async () => {
  await denyClipboardWrite();
  await page.getByRole("button", { name: "Copy the test key" }).click();
  const failed = page.getByRole("button", { name: "Couldn't copy the key" });
  await expect.element(failed).toBeVisible();
  await expect.element(failed.getByText("Couldn't copy the key")).toBeVisible();
  await expect.element(failed.getByText("Copy the test key")).not.toBeVisible();
});

testClipboard("keeps the custom feedback for its duration", async () => {
  const copy = page.getByRole("button", { name: "Copy the test key" });
  await copy.click();
  const copied = page.getByRole("button", { name: "Key copied" });
  await expect.element(copied).toBeVisible();
  // The default feedback lasts 2 seconds and this one lasts 4, so this wait
  // ends between them.
  await new Promise((resolve) => setTimeout(resolve, 3000));
  // A single read checks the feedback at this point.
  expect(copied.length).toBe(1);
  await expect.element(copy, { timeout: 3000 }).toBeVisible();
});
