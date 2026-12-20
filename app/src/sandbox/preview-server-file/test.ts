import { expect, test } from "vitest";
import { page } from "vitest/browser";

test("renders the code that the server file highlights", async () => {
  const file = page.getByRole("figure", { name: "counter.ts" });
  await expect.element(file).toMatchTextContent("return count + 1;");
  // Each token has a color for the light and the dark color scheme.
  expect(
    file.element().querySelector(".line [style*='--shiki-dark']"),
  ).toBeVisible();
  await expect
    .element(page.getByRole("button", { name: "Load counter.css" }))
    .toBeVisible();
});
