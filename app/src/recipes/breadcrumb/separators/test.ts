import { expect, test } from "vitest";
import { page } from "vitest/browser";

test.each(["Slash", "Chevron", "Pipe", "Dot"])(
  "keeps the marks of the %s trail hidden",
  async (name) => {
    const trail = page.getByRole("navigation", { name });
    await expect.element(trail.getByRole("listitem")).toHaveLength(3);
    await expect
      .element(page.getByRole("navigation", { name }))
      .toMatchTextContent(/Garden/);
  },
);

test("shows a custom mark in the children", async () => {
  await expect
    .element(page.getByRole("navigation", { name: "Dot" }))
    .toMatchTextContent("·");
});
