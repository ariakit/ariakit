import { expect, test } from "vitest";
import { page } from "vitest/browser";

test("updates native and custom headings with the outline", async () => {
  const chapter = page.getByRole("heading", { name: "Chapter" });
  const appendix = page.getByRole("heading", { name: "Appendix" });
  await expect.element(chapter).toHaveProperty("tagName", "H2");
  await expect.element(appendix).toHaveAttribute("aria-level", "2");

  await page.getByRole("button", { name: "Nest chapter" }).click();
  await expect.element(chapter).toHaveProperty("tagName", "H5");
  await expect.element(appendix).toHaveAttribute("aria-level", "5");

  await page.getByRole("button", { name: "Promote appendix" }).click();
  await expect.element(appendix).toHaveProperty("tagName", "H2");
  await expect.element(appendix).not.toHaveAttribute("role");
  await expect.element(appendix).not.toHaveAttribute("aria-level");
  await page.getByRole("button", { name: "Restore appendix" }).click();
  await expect.element(appendix).toHaveProperty("tagName", "H5");
});
