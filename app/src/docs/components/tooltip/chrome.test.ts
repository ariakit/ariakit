import { expect, test } from "vitest";
import { page, userEvent } from "vitest/browser";
import { hoverOver } from "#app/test-utils/browser/ariakit-ui.ts";

const hint = "Browse the code and report issues";

test("shows the link’s accessible description on hover", async () => {
  const link = page.getByRole("link", { name: "Ariakit on GitHub" });
  const tooltip = page.getByRole("tooltip", { name: hint });

  await expect.element(tooltip).not.toBeInTheDocument();
  await expect.element(link).toHaveAccessibleDescription(hint);
  await hoverOver(link);
  await expect.element(tooltip).toBeVisible();
});

test("shows the hint on focus and dismisses it on Escape", async () => {
  const link = page.getByRole("link", { name: "Ariakit on GitHub" });
  const tooltip = page.getByRole("tooltip", { name: hint });

  await userEvent.tab();
  await expect.element(link).toHaveFocus();
  await expect.element(tooltip).toBeVisible();
  await userEvent.keyboard("{Escape}");
  await expect.element(tooltip).not.toBeInTheDocument();
  await expect.element(link).toHaveFocus();
});
