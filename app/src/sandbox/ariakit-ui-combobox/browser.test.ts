import { expect, test } from "vitest";
import { page, commands } from "vitest/browser";

test("scrolls the search results while the field stays in place", async () => {
  const article = page.getByRole("article", { name: "Scrollable search" });
  const input = article.getByRole("combobox", {
    name: "Search shipping countries",
  });
  const list = article.getByRole("listbox", { name: "Shipping country" });
  await list.hover();
  const inputBox = input.element().getBoundingClientRect();
  await commands.wheel(0, 400);
  await expect.poll(() => list.element().scrollTop).toBeGreaterThan(0);
  await expect.element(input).toBeVisible();
  const scrolledInputBox = input.element().getBoundingClientRect();
  expect(scrolledInputBox.y).toBeCloseTo(inputBox.y);
  await input.fill("Norway");
  await expect.element(list.getByRole("option")).toHaveLength(1);
  await expect
    .element(list.getByRole("option", { name: "Norway" }))
    .toBeVisible();
});
