import { expect, test } from "vitest";
import { commands, page, userEvent } from "vitest/browser";

test("keeps the trail in view while the page scrolls", async () => {
  const trail = page.getByRole("navigation", { name: "Breadcrumb" });
  const link = trail.getByRole("link", { name: "Tools" });
  await expect.element(link).toBeInViewport();
  await userEvent.pointer({ coords: { x: 400, y: 400 } });
  await commands.wheel(0, 900);
  await expect
    .element(page.getByRole("heading", { name: "Pruning shears" }))
    .not.toBeInViewport();
  await expect.element(link).toBeInViewport();
});
