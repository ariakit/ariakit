import { expect, test } from "vitest";
import { page } from "vitest/browser";

test("takes the level of each heading from its place", async () => {
  const title = page.getByRole("heading", { name: "Banana bread", level: 2 });
  await expect.element(title).toBeVisible();
  expect(title.element().tagName).toBe("H2");
  for (const name of ["Ingredients", "Steps"]) {
    const heading = page.getByRole("heading", { name, level: 3 });
    await expect.element(heading).toBeVisible();
    expect(heading.element().tagName).toBe("H3");
  }
});
