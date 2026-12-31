import { expect, test } from "vitest";
import { page } from "vitest/browser";
import { getBox } from "#app/test-utils/browser/ariakit-ui.ts";

test("shows and hides the sidebar and stays in place", async () => {
  const toggle = page.getByRole("button", { name: "Show sidebar" });
  const sidebar = page.getByRole("navigation", { name: "Notes" });
  await expect.element(toggle).toHaveAttribute("aria-pressed", "true");
  await expect.element(sidebar).toBeVisible();
  const box = getBox(toggle);
  await toggle.click();
  await expect.element(toggle).toHaveAttribute("aria-pressed", "false");
  await expect.element(sidebar).not.toBeInTheDocument();
  expect(getBox(toggle).x).toBe(box.x);
  await toggle.click();
  await expect.element(toggle).toHaveAttribute("aria-pressed", "true");
  await expect.element(sidebar).toBeVisible();
});

test("keeps the sidebar in a window narrower than the default breakpoint", async () => {
  await page.viewport(400, 700);
  await expect
    .element(page.getByRole("navigation", { name: "Notes" }))
    .toBeVisible();
});
