import { expect, test } from "vitest";
import { page, userEvent } from "vitest/browser";
import { hoverOver } from "#app/test-utils/browser/ariakit-ui.ts";

test("dismissing the invitation returns focus to its link", async () => {
  const link = page.getByRole("link", { name: "View invitation" });
  const disclosure = page.getByRole("button", { name: "Invitation details" });
  const card = page.getByRole("dialog", { name: "Design review" });
  await page.getByRole("button", { name: "After profile" }).click();
  await userEvent.tab();
  await expect.element(link).toHaveFocus();
  await userEvent.tab();
  await expect.element(disclosure).toHaveFocus();
  await userEvent.keyboard("{Enter}");
  await expect.element(disclosure).toHaveAttribute("aria-expanded", "true");
  await expect.element(card).toHaveAccessibleDescription("Friday at noon");

  const close = card.getByRole("button", { name: "Close" });
  await expect.element(close).toHaveFocus();
  await close.click();
  await expect.element(card).not.toBeInTheDocument();
  await expect.element(link).toHaveFocus();
});

test("removing the invitation link cancels its pending hovercard", async () => {
  const link = page.getByRole("link", { name: "View invitation" });
  await page.getByRole("button", { name: "After profile" }).click();
  await userEvent.tab();
  await expect.element(link).toHaveFocus();
  await hoverOver(link);
  await userEvent.keyboard("{Delete}");

  const status = page.getByRole("status");
  await expect.element(status).toHaveTextContent("Invitation removed");

  // A key press resets hover intent. Move again while the 500ms show timer
  // could still be pending, then cross its deadline before checking absence.
  await status.hover({ position: { x: 2, y: 2 } });
  await new Promise((resolve) => setTimeout(resolve, 500));
  await expect
    .element(page.getByRole("dialog", { name: "Design review" }))
    .not.toBeInTheDocument();
});
