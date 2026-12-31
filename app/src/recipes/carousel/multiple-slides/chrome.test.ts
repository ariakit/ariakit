import { expect, test } from "vitest";
import { page } from "vitest/browser";

test("shows more slides as the width grows", async () => {
  const carousel = page.getByRole("region", { name: "Meal ideas" });
  // The slides that fit whole in the viewport, which the basis classes set.
  const getWholeSlides = () => {
    const nodes = carousel.getByRole("group").elements();
    const viewport = nodes[0]?.parentElement;
    if (!viewport) return 0;
    const box = viewport.getBoundingClientRect();
    return nodes.filter((node) => {
      const rect = node.getBoundingClientRect();
      return rect.left >= box.left - 1 && rect.right <= box.right + 1;
    }).length;
  };
  await page.viewport(1100, 800);
  await expect.poll(getWholeSlides).toBe(3);
  await page.viewport(640, 800);
  await expect.poll(getWholeSlides).toBe(2);
  await page.viewport(400, 800);
  await expect.poll(getWholeSlides).toBe(1);
  // Every slide keeps its own tab.
  await expect.element(carousel.getByRole("tab")).toHaveLength(7);
});
