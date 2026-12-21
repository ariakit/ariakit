import { expect, test } from "vitest";
import { page, userEvent } from "vitest/browser";

test("changes from a desktop popover to a mobile modal", async () => {
  const acceptButton = page.getByRole("button", { name: "Accept" });

  const disclosure = page.getByRole("button", { name: "Accept invite" });
  const popover = page.getByRole("dialog", { name: "Team meeting" });

  await page.viewport(768, 480);
  await disclosure.click();
  await expect.element(popover).toBeVisible();
  await expect.element(acceptButton).toHaveFocus();
  await userEvent.pointer({ coords: { x: 10, y: 10 }, keys: "[MouseLeft]" });
  await expect.element(popover).not.toBeInTheDocument();
  await expect.element(disclosure).not.toHaveFocus();

  await disclosure.click();
  await page.viewport(480, 768);
  // The modal replaces the desktop positioning wrapper.
  await expect
    .poll(() => {
      const wrapper = popover.element().parentElement;
      if (!wrapper) return null;
      const { position, bottom } = getComputedStyle(wrapper);
      return { position, bottom };
    })
    .toEqual({ position: "fixed", bottom: "0px" });
  await expect.element(acceptButton).toHaveFocus();
  await userEvent.pointer({ coords: { x: 10, y: 700 }, keys: "[MouseLeft]" });
  await expect.element(popover).not.toBeInTheDocument();
  await expect.element(disclosure).not.toHaveFocus();

  await disclosure.click();
  await expect.element(acceptButton).toHaveFocus();
});
