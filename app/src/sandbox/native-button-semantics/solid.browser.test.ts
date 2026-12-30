import { expect, test } from "vitest";
import { page, userEvent } from "vitest/browser";

test("shows keyboard focus on a clicked div button after Space", async () => {
  const button = page.getByRole("button", { name: "Div button" });
  await button.click();
  await expect.element(button).toHaveFocus();
  await expect.element(button).not.toHaveAttribute("data-focus-visible");
  await userEvent.keyboard("{Space}");
  await expect.element(button).toHaveAttribute("data-focus-visible", "true");
});

test("a disabled link can be tabbable without accepting clicks", async () => {
  const link = page.getByRole("link", { name: "Billing" });
  await expect.element(link).toHaveAttribute("tabindex", "-1");
  await expect.element(link).not.toHaveAttribute("disabled");
  await expect.element(link).toHaveStyle("pointer-events: none");

  await page.getByRole("button", { name: "Include unavailable links" }).click();
  await userEvent.tab();
  await expect.element(link).toHaveFocus();
  await expect.element(link).toHaveAttribute("aria-disabled", "true");
  await expect.element(link).toHaveAttribute("data-truly-disabled", "false");
  await expect.element(link).toHaveStyle("pointer-events: auto");
  await link.hover();
  await link.click({ force: true });
  await expect
    .element(page.getByText("Billing details"))
    .not.toBeInTheDocument();
  expect(location.hash).not.toBe("#billing");
});
