import { expect, test } from "vitest";
import { page } from "vitest/browser";

test("clips the longest folder first and keeps the button in the frame", async () => {
  await page.viewport(400, 600);
  const isClipped = (name: string) => {
    const label = page
      .getByRole("link", { name })
      .getByCss(".ui-breadcrumb-label--truncate")
      .element();
    return label.scrollHeight > label.clientHeight;
  };
  await expect.poll(() => isClipped("components")).toBe(true);
  expect(isClipped("src")).toBe(false);
  expect(isClipped("ui")).toBe(false);
  const element = page.getByRole("button", { name: "Copy path" }).element();
  const frame = element.parentElement?.getBoundingClientRect();
  const box = element.getBoundingClientRect();
  expect(box.right).toBeLessThanOrEqual(frame?.right ?? 0);
});
