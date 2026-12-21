import { expect, test } from "vitest";
import { page } from "vitest/browser";

test("keeps the scroll position of the code for each tab", async () => {
  const getScrollLeft = (name: string) =>
    page.getByRole("region", { name }).element().scrollLeft;
  page.getByRole("region", { name: "npm" }).element().scrollTo({ left: 80 });
  await expect.poll(() => getScrollLeft("npm")).toBe(80);
  // The pnpm command starts at the start of its line.
  await page.getByRole("tab", { name: "pnpm" }).click();
  await expect.poll(() => getScrollLeft("pnpm")).toBe(0);
  await page.getByRole("tab", { name: "npm" }).click();
  await expect.poll(() => getScrollLeft("npm")).toBe(80);
});
