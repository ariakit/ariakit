import { expect, test } from "vitest";
import { page, userEvent } from "vitest/browser";
import { getBox } from "#app/test-utils/browser/ariakit-ui.ts";

test("opens at the pointer with a right click", async () => {
  const area = page.getByText("Right-click here");
  const menu = page.getByRole("menu", { name: "Page" });
  await expect.element(menu).not.toBeInTheDocument();
  await area.click({ button: "right", position: { x: 40, y: 30 } });
  await expect.element(menu).toBeVisible();
  const { x, y } = getBox(area);
  // The position of a click starts inside the border of 1px.
  await expect.poll(() => Math.round(getBox(menu).x - x)).toBe(41);
  await expect.poll(() => Math.round(getBox(menu).y - y)).toBe(31);
  await userEvent.keyboard("{Escape}");
  await expect.element(menu).not.toBeInTheDocument();
});
