import { expect, test } from "vitest";
import { page } from "vitest/browser";
import { hoverOver } from "#app/test-utils/browser/ariakit-ui.ts";
import {
  denyClipboardWrite,
  testClipboard,
} from "#app/test-utils/browser/clipboard.ts";

test("reports a failed copy", async () => {
  await denyClipboardWrite();
  const copy = page.getByRole("button", { name: "Copy invite code" });
  await hoverOver(copy);
  await expect
    .element(page.getByRole("tooltip", { name: "Copy invite code" }))
    .toBeVisible();
  await copy.click();
  await expect
    .element(page.getByRole("tooltip", { name: "Couldn't copy" }))
    .toBeVisible();
  const failed = page.getByRole("button", { name: "Couldn't copy" });
  await expect.element(failed).toBeVisible();
  await expect.element(failed.getByCss("svg.tabler-icon-x")).toBeVisible();
});

testClipboard(
  "copies the value and reports it until the feedback ends",
  async ({ clipboard }) => {
    const copy = page.getByRole("button", { name: "Copy invite code" });
    await hoverOver(copy);
    await expect
      .element(page.getByRole("tooltip", { name: "Copy invite code" }))
      .toBeVisible();
    const button = copy.element();
    await copy.click();
    await expect.element(button).toHaveAccessibleName("Copied");
    await expect
      .element(page.getByRole("tooltip", { name: "Copied" }))
      .toBeVisible();
    const copied = page.getByRole("button", { name: "Copied" });
    await expect.element(copied).toBeVisible();
    // On a touch screen, the icon is the only visible feedback.
    await expect
      .element(copied.getByCss("svg.tabler-icon-check"))
      .toBeVisible();
    const text = await clipboard.readText();
    expect(text).toBe("7F3K-2PLQ");
    await expect.element(copy, { timeout: 4000 }).toBeVisible();
    await expect
      .element(page.getByRole("tooltip", { name: "Copy invite code" }))
      .toBeVisible();
    await expect.element(copy.getByCss("svg.tabler-icon-copy")).toBeVisible();
  },
);

testClipboard(
  "shows the feedback for the full duration after each copy",
  async () => {
    await page.getByRole("button", { name: "Copy invite code" }).click();
    const copied = page.getByRole("button", { name: "Copied" });
    await expect.element(copied).toBeVisible();
    // The feedback lasts 2 seconds, so the second copy comes while the feedback
    // of the first one shows.
    await new Promise((resolve) => setTimeout(resolve, 1500));
    // A late click would find the first name again, and the feedback would
    // still restart from it.
    await page
      .getByRole("button", { name: /^(Copy invite code|Copied)$/ })
      .click();
    // The feedback of the first copy would end 0.5 seconds after the second
    // copy, and the feedback of the second copy ends 2 seconds after it. This
    // wait ends between them.
    await new Promise((resolve) => setTimeout(resolve, 1000));
    // A single read checks the feedback at this point.
    expect(copied.length).toBe(1);
    await expect
      .element(page.getByRole("button", { name: "Copy invite code" }), {
        timeout: 4000,
      })
      .toBeVisible();
  },
);
