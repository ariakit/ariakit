import { expect, test } from "vitest";
import { page, userEvent, commands } from "vitest/browser";

// https://github.com/ariakit/ariakit/issues/1662
test("does not hide an open hovercard on wheel", async () => {
  const anchor = page.getByRole("link", { name: "@ariakit.com" });
  const hovercard = page.getByRole("dialog", { name: "Ariakit profile" });

  await anchor.hover();
  await expect.element(hovercard).toBeVisible();
  await userEvent.pointer({ coords: { x: 0, y: 0 } });
  await expect.element(hovercard).not.toBeInTheDocument();
  await anchor.hover();
  await expect.element(hovercard).toBeVisible();
  await commands.wheel(0, 300);
  await new Promise((resolve) => setTimeout(resolve, 300));
  await expect.element(hovercard).toBeVisible();
  await userEvent.pointer({ coords: { x: 0, y: 0 } });
  await expect.element(hovercard).not.toBeInTheDocument();
});
