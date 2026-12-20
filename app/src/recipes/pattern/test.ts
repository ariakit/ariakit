import { expect, test } from "vitest";
import { page } from "vitest/browser";

test("renders the hero section with its content", async () => {
  const hero = page.getByRole("region", { name: "Release notes" });
  expect(hero.element().tagName).toBe("SECTION");
  await expect
    .element(page.getByRole("heading", { name: "Release notes" }))
    .toBeInTheDocument();
  await expect
    .element(page.getByRole("button", { name: "Read the changelog" }))
    .toBeInTheDocument();
});
