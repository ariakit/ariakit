import { expect, test } from "vitest";
import { page, userEvent } from "vitest/browser";
import { hoverOver } from "#app/test-utils/browser/ariakit-ui.ts";
import { hoverPastShowTimeout } from "#app/test-utils/browser/tooltip.ts";

test("keeps focus on a button when its label hides or shows", async () => {
  const share = page.getByRole("button", { name: "Share" });
  share.element().focus();
  await page.viewport(360, 600);
  await expect.element(share.getByText("Share")).not.toBeVisible();
  // The button measures its label in a ResizeObserver callback. The tooltip can
  // show only after that update commits, which is when focus could go.
  await hoverOver(share);
  await expect
    .element(page.getByRole("tooltip", { name: "Share" }))
    .toBeVisible();
  await expect.element(share).toHaveFocus();
  await page.viewport(1280, 720);
  await expect.element(share.getByText("Share")).toBeVisible();
  // The tooltip closes when the same callback updates the text.
  await expect.element(page.getByRole("tooltip")).toHaveLength(0);
  await expect.element(share).toHaveFocus();
});

test("has no tooltip while the label shows", async () => {
  const share = page.getByRole("button", { name: "Share" });
  await expect.element(share.getByText("Share")).toBeVisible();
  await hoverPastShowTimeout(share);
  await expect.element(page.getByRole("tooltip")).toHaveLength(0);
});

test("shows the label in the tooltip while it is hidden", async () => {
  const share = page.getByRole("button", { name: "Share" });
  // A narrow viewport narrows the bar, and the container query hides the
  // labels.
  await page.viewport(360, 600);
  await expect.element(share.getByText("Share")).not.toBeVisible();
  await userEvent.pointer({ coords: { x: 0, y: 0 } });
  await hoverOver(share);
  await expect
    .element(page.getByRole("tooltip", { name: "Share" }))
    .toBeVisible();
});
