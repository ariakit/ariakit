import { expect, test } from "vitest";
import { page } from "vitest/browser";

test("ignores scrolling in the reader while the article is unmounted", async () => {
  const article = page.getByRole("tabpanel", { name: "Article" });
  const reader = page.getByRole("region", { name: "Reader" }).element();
  const scroll = async (top: number) => {
    // The panel saves its offset when the browser delivers the scroll event.
    await new Promise<void>((resolve) => {
      reader.addEventListener("scroll", () => resolve(), { once: true });
      reader.scrollTo(0, top);
    });
  };
  await expect.element(article).toBeVisible();
  await scroll(40);
  await page.getByRole("button", { name: "Hide article" }).click();
  await expect.element(article).not.toBeInTheDocument();
  await scroll(80);
  await page.getByRole("button", { name: "Show article" }).click();
  await expect.element(article).toBeVisible();
  await expect.poll(() => reader.scrollTop).toBe(40);
});
