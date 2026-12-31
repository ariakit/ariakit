import { expect, test } from "vitest";
import { page, userEvent } from "vitest/browser";

test("shows and hides each layer of the map on its own", async () => {
  const transit = page.getByRole("button", { name: "Transit" });
  const cycling = page.getByRole("button", { name: "Cycling" });
  const map = page.getByRole("img", { name: /^Map of Alder Bay/ });
  await expect
    .element(map)
    .toHaveAccessibleName("Map of Alder Bay. Layers: Transit, Places");
  await cycling.click();
  await expect.element(cycling).toHaveAttribute("aria-pressed", "true");
  await expect.element(transit).toHaveAttribute("aria-pressed", "true");
  await expect
    .element(map)
    .toHaveAccessibleName("Map of Alder Bay. Layers: Transit, Cycling, Places");
  await transit.click();
  await expect.element(transit).toHaveAttribute("aria-pressed", "false");
  await expect
    .element(map)
    .toHaveAccessibleName("Map of Alder Bay. Layers: Cycling, Places");
});

test("moves between the toggles with the arrow keys", async () => {
  const transit = page.getByRole("button", { name: "Transit" });
  const cycling = page.getByRole("button", { name: "Cycling" });
  await userEvent.tab();
  await expect.element(transit).toHaveFocus();
  await userEvent.keyboard("{ArrowRight}");
  await expect.element(cycling).toHaveFocus();
  await userEvent.keyboard("{Enter}");
  await expect.element(cycling).toHaveAttribute("aria-pressed", "true");
  await expect.element(cycling).toHaveFocus();
  // The toolbar is one tab stop.
  await userEvent.tab({ shift: true });
  await expect.element(cycling).not.toHaveFocus();
  await expect.element(transit).not.toHaveFocus();
});

test("hides the labels and keeps the names in a narrow map", async () => {
  const transit = page.getByRole("button", { name: "Transit" });
  const label = page.getByText("Transit", { exact: true });
  await page.viewport(900, 700);
  await expect
    .poll(() => label.element().getBoundingClientRect().width)
    .toBeGreaterThan(20);
  await page.viewport(400, 700);
  await expect
    .poll(() => label.element().getBoundingClientRect().width)
    .toBeLessThanOrEqual(1);
  await expect.element(transit).toHaveAccessibleName("Transit");
  const box = transit.element().getBoundingClientRect();
  expect(box.width).toBeCloseTo(box.height, 0);
});
