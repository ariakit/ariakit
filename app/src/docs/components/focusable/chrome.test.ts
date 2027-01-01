import { expect, test } from "vitest";
import { page, userEvent } from "vitest/browser";
import { flushFrames } from "#app/test-utils/browser.ts";

const region = page.getByRole("region", { name: "House rules" });
const hint = page.getByText("Press ↓ to scroll");

test("shows the hint and scrolls with the keyboard", async () => {
  await expect.element(region).toBeVisible();
  await expect.element(hint).not.toBeInTheDocument();
  await userEvent.tab();
  await expect.element(region).toHaveFocus();
  await expect.element(hint).toBeVisible();
  await userEvent.keyboard("{ArrowDown}");
  await expect.poll(() => region.element().scrollTop).toBeGreaterThan(0);
  await userEvent.tab();
  await expect.element(hint).not.toBeInTheDocument();
});

test("shows the hint after a click only when people press a key", async () => {
  await region.click();
  await expect.element(region).toHaveFocus();
  // Focusable runs onFocusVisible on the frame after the focus, and nothing on
  // the page shows that the frame has passed.
  await flushFrames();
  await expect.element(hint).not.toBeInTheDocument();
  await userEvent.keyboard("{ArrowDown}");
  await expect.element(hint).toBeVisible();
});
