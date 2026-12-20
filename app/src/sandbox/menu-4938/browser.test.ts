import { expect, test } from "vitest";
import { page, userEvent } from "vitest/browser";

async function openAtViewportEdge() {
  const menuButton = page.getByRole("button", { name: "Actions" });
  await expect.element(menuButton).toBeVisible();
  // Leave only the bottom ten pixels visible, so a scroll on close is
  // observable.
  const element = menuButton.element();
  const scrollY = window.scrollY + element.getBoundingClientRect().bottom - 10;
  window.scrollTo(0, scrollY);
  const rect = element.getBoundingClientRect();
  const coords = { x: rect.left + rect.width / 2, y: rect.bottom - 5 };
  await userEvent.pointer({ coords, keys: "[MouseLeft]" });
  await expect.element(page.getByRole("menu")).toBeVisible();
  return { menuButton, scrollY };
}

test("clicking a menu item scrolls the menu button into view", async () => {
  const { menuButton, scrollY } = await openAtViewportEdge();
  await page.getByText("CLICK THIS").click();
  await expect.element(page.getByRole("menu")).not.toBeInTheDocument();
  await expect.element(menuButton).toHaveFocus();

  await expect.poll(() => window.scrollY).toBeLessThan(scrollY);
});

test("clicking outside does not scroll the menu button into view", async () => {
  const { scrollY } = await openAtViewportEdge();
  await userEvent.pointer({ coords: { x: 10, y: 5 }, keys: "[MouseLeft]" });
  await expect.element(page.getByRole("menu")).not.toBeInTheDocument();

  await expect.poll(() => window.scrollY).toBe(scrollY);
});
