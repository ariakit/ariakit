import { expect, test } from "vitest";
import { page, userEvent } from "vitest/browser";
import { flushFrames } from "#app/test-utils/browser.ts";

test("preserves React ref cleanup", async () => {
  await expect
    .element(page.getByRole("button", { name: "Unmount button" }))
    .toBeVisible();
  await expect
    .element(page.getByText("Connected portal content"))
    .toBeVisible();
  await expect
    .element(page.getByText("Button object ref attached: yes"))
    .toBeVisible();
  await expect
    .element(page.getByText("Plain button object ref attached: yes"))
    .toBeVisible();

  await userEvent.keyboard("b");
  await expect
    .element(page.getByText("Button shortcut count: 1"))
    .toBeVisible();
  await userEvent.keyboard("b");
  await expect
    .element(page.getByText("Button shortcut count: 2"))
    .toBeVisible();

  await page.getByRole("button", { name: "Unmount button" }).click();
  await expect
    .element(page.getByRole("button", { name: "Observed button" }))
    .not.toBeInTheDocument();
  await expect
    .element(page.getByText("External button detached: yes"))
    .toBeVisible();
  await expect
    .element(page.getByText("Button object ref detached: yes"))
    .toBeVisible();
  await userEvent.keyboard("b");
  await userEvent.keyboard("b");
  // Cleanup removes the shortcut, so the key presses produce no positive state
  // to await. Cross its update checkpoint before asserting no change.
  await flushFrames();
  await expect
    .element(page.getByText("Button shortcut count: 2"))
    .toBeVisible();
  await expect
    .element(page.getByText("Button shortcut count: 3"))
    .not.toBeInTheDocument();

  await page.getByRole("button", { name: "Unmount plain button" }).click();
  await expect
    .element(page.getByRole("button", { name: "Plain button" }))
    .not.toBeInTheDocument();
  await expect
    .element(page.getByText("Plain button detached: yes"))
    .toBeVisible();
  await expect
    .element(page.getByText("Plain button object ref detached: yes"))
    .toBeVisible();

  await userEvent.keyboard("p");
  await expect
    .element(page.getByText("Portal shortcut count: 1"))
    .toBeVisible();
  await userEvent.keyboard("p");
  await expect
    .element(page.getByText("Portal shortcut count: 2"))
    .toBeVisible();
  await page.getByRole("button", { name: "Unmount portal" }).click();
  await expect
    .element(page.getByText("Portal content"))
    .not.toBeInTheDocument();
  await expect
    .element(page.getByText("Portal cleanup connected: yes"))
    .toBeVisible();
  await userEvent.keyboard("p");
  await userEvent.keyboard("p");
  // Cleanup removes the shortcut, so the key presses produce no positive state
  // to await. Cross its update checkpoint before asserting no change.
  await flushFrames();
  await expect
    .element(page.getByText("Portal shortcut count: 2"))
    .toBeVisible();
  await expect
    .element(page.getByText("Portal shortcut count: 3"))
    .not.toBeInTheDocument();

  await userEvent.keyboard("c");
  await expect
    .element(page.getByText("Connected portal shortcut count: 1"))
    .toBeVisible();
  await userEvent.keyboard("c");
  await expect
    .element(page.getByText("Connected portal shortcut count: 2"))
    .toBeVisible();
  await page.getByRole("button", { name: "Unmount connected portal" }).click();
  await expect
    .element(page.getByText("Connected portal content"))
    .not.toBeInTheDocument();
  await expect
    .element(page.getByCss("#connected-portal-root"))
    .toBeInTheDocument();
  await userEvent.keyboard("c");
  await userEvent.keyboard("c");
  // Cleanup removes the shortcut, so the key presses produce no positive state
  // to await. Cross its update checkpoint before asserting no change.
  await flushFrames();
  await expect
    .element(page.getByText("Connected portal shortcut count: 2"))
    .toBeVisible();
  await expect
    .element(page.getByText("Connected portal shortcut count: 3"))
    .not.toBeInTheDocument();

  await page
    .getByRole("button", { name: "Unmount non-function portal" })
    .click();
  await expect
    .element(page.getByText("Non-function portal content"))
    .not.toBeInTheDocument();
  await expect
    .element(page.getByText("Non-function portal detached: yes"))
    .toBeVisible();
});
