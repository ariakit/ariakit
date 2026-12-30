import { expect, test } from "vitest";
import { page } from "vitest/browser";

// https://github.com/ariakit/ariakit/issues/9022
test("keeps the menu name when the id of the menu button changes", async () => {
  const status = page.getByRole("button", { name: "Status" });
  await expect.element(status).toHaveAttribute("id", "task-1-status");
  await page.getByRole("button", { name: "Next task" }).click();
  await expect.element(status).toHaveAttribute("id", "task-2-status");
  await status.click();
  await expect
    .element(page.getByRole("menu", { name: "Status" }))
    .toBeVisible();
});

// https://github.com/ariakit/ariakit/issues/9022
test("keeps the name of an open menu when only its menu button renders with another id", async () => {
  const actions = page.getByRole("button", { name: "Invoice actions" });
  const menu = page.getByRole("menu", { name: "Invoice actions" });
  await actions.click();
  await expect.element(menu).toBeVisible();
  await page.getByRole("button", { name: "Save invoice" }).click();
  await expect.element(actions).toHaveAttribute("id", "invoice-1-actions");
  await expect.element(menu).toBeVisible();
});

test("keeps the label from a render function when the id of the menu button changes", async () => {
  await page.getByRole("button", { name: "Next task" }).click();
  const reviewers = page.getByRole("button", { name: "Reviewers" });
  await expect.element(reviewers).toHaveAttribute("id", "task-2-reviewers");
  await reviewers.click();
  await expect
    .element(page.getByRole("menu", { name: "People who review task 2" }))
    .toBeVisible();
});

// https://github.com/ariakit/ariakit/pull/9001
test("keeps the menu name when a render function sets a label only on a menu that its button names", async () => {
  const priority = page.getByRole("button", { name: "Priority" });
  const menu = page.getByRole("menu", { name: "Priority" });
  await priority.click();
  await expect.element(menu).toBeVisible();
  await page.getByRole("button", { name: "Next task" }).click();
  await expect.element(priority).toHaveAttribute("id", "task-2-priority");
  await priority.click();
  await expect.element(menu).toBeVisible();
});

// https://github.com/ariakit/ariakit/issues/7315
test("does not keep the previous disclosure label", async () => {
  await page.getByRole("button", { name: "Initial disclosure" }).click();

  const menu = page.getByRole("menu");
  await expect.element(menu).toBeVisible();
  await expect
    .element(menu)
    .toHaveAttribute("aria-labelledby", "initial-disclosure");

  await page.getByRole("button", { name: "Replacement disclosure" }).click();

  await expect
    .element(page.getByRole("status", { name: "Current disclosure" }))
    .toMatchTextContent("Replacement disclosure");
  await expect.element(menu).not.toHaveAttribute("aria-labelledby");
});
