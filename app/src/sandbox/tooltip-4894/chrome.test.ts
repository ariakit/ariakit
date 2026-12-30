import { expect, test } from "vitest";
import { page } from "vitest/browser";

// See https://github.com/ariakit/ariakit/issues/4894
test("does not loop when multiple tooltips are forced open", async () => {
  await page.getByRole("button", { name: "Show forced tooltips" }).click();
  await expect
    .element(page.getByRole("tooltip", { name: "FORCED ONE" }))
    .toBeVisible();
  await expect
    .element(page.getByRole("tooltip", { name: "FORCED TWO" }))
    .toBeVisible();
  await expect
    .element(page.getByRole("tooltip", { name: "FORCED THREE" }))
    .toBeVisible();
  await expect
    .element(page.getByText(/Forced close requests: [1-9]\d*/))
    .toBeVisible();
});

test("hides controlled tooltips that accept setOpen updates", async () => {
  const managedOneTooltip = page.getByRole("tooltip", { name: "MANAGED ONE" });
  const managedTwoTooltip = page.getByRole("tooltip", { name: "MANAGED TWO" });

  await page.getByRole("button", { name: "Open managed one" }).click();
  await expect.element(managedOneTooltip).toBeVisible();
  await expect.element(managedTwoTooltip).not.toBeInTheDocument();

  await page.getByRole("button", { name: "Open managed two" }).click();
  await expect.element(managedOneTooltip).not.toBeInTheDocument();
  await expect.element(managedTwoTooltip).toBeVisible();
});

test("keeps managed tooltips active after forced tooltips reopen", async () => {
  const managedOneTooltip = page.getByRole("tooltip", { name: "MANAGED ONE" });

  await page.getByRole("button", { name: "Show forced tooltips" }).click();
  await page.getByRole("button", { name: "Open managed one" }).click();
  await expect.element(managedOneTooltip).toBeVisible();

  await page.getByRole("button", { name: "Open managed two" }).click();
  await expect.element(managedOneTooltip).not.toBeInTheDocument();
  await expect
    .element(page.getByRole("tooltip", { name: "MANAGED TWO" }))
    .toBeVisible();
  await expect
    .element(page.getByRole("tooltip", { name: "FORCED ONE" }))
    .toBeVisible();
  await expect
    .element(page.getByRole("tooltip", { name: "FORCED TWO" }))
    .toBeVisible();
  await expect
    .element(page.getByRole("tooltip", { name: "FORCED THREE" }))
    .toBeVisible();
});
