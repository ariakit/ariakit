import { expect, test } from "vitest";
import { page } from "vitest/browser";

// https://github.com/ariakit/ariakit/issues/7750
test("keeps the portal element in its place when the prop changes to null and back", async () => {
  const workspace = page.getByRole("region", { name: "Workspace" });
  await expect
    .element(workspace.getByRole("group", { name: "Dock" }).getByText("Notes"))
    .toBeVisible();

  await page.getByRole("button", { name: "Undock notes" }).click();
  await expect
    .element(page.getByRole("button", { name: "Dock notes" }))
    .toBeVisible();
  // The notes move to the default portal node, outside the workspace. The dock
  // is an element of the app, so it stays in the workspace.
  await expect.element(page.getByText("Notes")).toBeVisible();
  await expect.element(workspace.getByText("Notes")).not.toBeInTheDocument();
  await expect
    .element(workspace.getByRole("group", { name: "Dock" }))
    .toBeVisible();

  await page.getByRole("button", { name: "Dock notes" }).click();
  await expect
    .element(page.getByRole("button", { name: "Undock notes" }))
    .toBeVisible();
  await expect
    .element(workspace.getByRole("group", { name: "Dock" }).getByText("Notes"))
    .toBeVisible();
});

// https://github.com/ariakit/ariakit/issues/7750
test("lets the app remove the portal element after the prop changed to null", async () => {
  await page.getByRole("button", { name: "Undock notes" }).click();
  await expect
    .element(page.getByRole("button", { name: "Dock notes" }))
    .toBeVisible();

  await page.getByRole("button", { name: "Remove dock" }).click();
  // React removes the dock from the workspace. The workspace still renders, and
  // the notes stay in the default portal node.
  await expect
    .element(page.getByRole("button", { name: "Dock notes" }))
    .toBeVisible();
  await expect.element(page.getByText("Notes")).toBeVisible();
  await expect
    .element(page.getByRole("group", { name: "Dock" }))
    .not.toBeInTheDocument();
});
