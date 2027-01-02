import { expect, test } from "vitest";
import { page } from "vitest/browser";
import { getBox } from "#app/test-utils/browser/ariakit-ui.ts";
import {
  denyClipboardWrite,
  testClipboard,
} from "#app/test-utils/browser/clipboard.ts";

testClipboard(
  "shows the feedback in place of the name and keeps the value",
  async ({ clipboard }) => {
    const copy = page.getByRole("button", { name: "Copy Rose #e11d48" });
    const before = getBox(copy);
    await copy.click();
    const copied = page.getByRole("button", { name: "Copied #e11d48" });
    await expect.element(copied).toBeVisible();
    await expect
      .element(copied.getByCss("svg.tabler-icon-check"))
      .toBeVisible();
    await expect.element(copied.getByText("Copy Rose")).not.toBeVisible();
    expect(getBox(copied).toJSON()).toEqual(before.toJSON());
    expect(await clipboard.readText()).toBe("#e11d48");
    // Only the pressed button reports the copy.
    await expect
      .element(page.getByRole("button", { name: "Copy Amber #d97706" }))
      .toBeVisible();
    await expect.element(copy, { timeout: 4000 }).toBeVisible();
  },
);

test("keeps the value and the size after a failed copy", async () => {
  await denyClipboardWrite();
  const copy = page.getByRole("button", { name: "Copy Indigo #4f46e5" });
  const before = getBox(copy);
  await copy.click();
  const failed = page.getByRole("button", { name: "Couldn't copy #4f46e5" });
  await expect.element(failed).toBeVisible();
  await expect.element(failed.getByCss("svg.tabler-icon-x")).toBeVisible();
  // The value stays, so people can still select or type it.
  await expect.element(failed.getByText("#4f46e5")).toBeVisible();
  expect(getBox(failed).toJSON()).toEqual(before.toJSON());
});
