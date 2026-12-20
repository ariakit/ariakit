import { expect, test } from "vitest";
import { page } from "vitest/browser";

test("moves focus to the next step after marking a step as done", async () => {
  await page.getByRole("button", { name: "Mark as done" }).click();
  const team = page.getByRole("button", { name: /Invite your team/ });
  await expect.element(team).toHaveFocus();
  await expect.element(team).toHaveAttribute("aria-expanded", "true");

  await page.getByRole("button", { name: "Mark as done" }).click();
  const project = page.getByRole("button", {
    name: /Create your first project/,
  });
  await expect.element(project).toHaveFocus();
  await expect.element(project).toHaveAttribute("aria-expanded", "true");

  // With no step left, focus stays on the button of the finished step.
  await page.getByRole("button", { name: "Mark as done" }).click();
  await expect.element(project).toHaveFocus();
  await expect.element(project).toHaveAttribute("aria-expanded", "false");
});
