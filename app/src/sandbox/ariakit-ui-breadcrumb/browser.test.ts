import { expect, test } from "vitest";
import { page } from "vitest/browser";

test("keeps a short scrolling trail with clipped labels in view", () => {
  const trail = page.getByRole("navigation", {
    name: "Scrolling clipped labels",
  });
  const element = trail.element();
  const step = trail.getByRole("link").first().element();
  expect(step.getBoundingClientRect().left).toBeGreaterThanOrEqual(
    element.getBoundingClientRect().left,
  );
  expect(element.scrollWidth).toBe(element.clientWidth);
});

test("keeps a link with a truncating label in a list item with a role clickable", async () => {
  await page.getByRole("link", { name: "Orchard" }).click();
  await expect.poll(() => location.href).toMatch(/#orchard$/);
});
