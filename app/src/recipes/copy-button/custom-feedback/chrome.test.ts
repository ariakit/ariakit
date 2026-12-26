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

test("keeps the text of a failed copy while it leaves", async () => {
  await denyClipboardWrite();
  const copy = page.getByRole("button", { name: "Copy the test key" });
  await copy.click();
  const failure = page.getByText("Couldn't copy the key");
  await expect.element(failure).toBeVisible();
  // The feedback lasts 4 seconds, and then its text leaves. A change of the
  // text at that moment would show the text of a successful copy.
  await expect.element(copy, { timeout: 5000 }).toBeVisible();
  await expect.element(failure).not.toBeVisible();
  await expect.element(page.getByText("Key copied")).toHaveLength(0);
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
