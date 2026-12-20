import { expect, test } from "vitest";
import { page, userEvent } from "vitest/browser";

// https://github.com/ariakit/ariakit/issues/2983
test("counts one opening while moving within a shadow anchor", async () => {
  const opened1TimesText = page.getByText("Opened 1 times");

  const anchor = page.getByRole("link", { name: "@ariakit.com" });
  const hovercard = page.getByRole("dialog", { name: "Ariakit" });

  await anchor.hover();
  await expect.element(hovercard).toBeVisible();
  await expect.element(opened1TimesText).toBeVisible();
  await anchor.hover({ position: { x: 10, y: 10 } });
  await expect.element(opened1TimesText).toBeVisible();
  await anchor.hover({ position: { x: 20, y: 10 } });
  await expect.element(opened1TimesText).toBeVisible();
  await userEvent.pointer({ coords: { x: 0, y: 0 } });
  await expect.element(hovercard).not.toBeInTheDocument();
  await anchor.hover();
  await expect.element(hovercard).toBeVisible();
  await expect.element(page.getByText("Opened 2 times")).toBeVisible();
});
