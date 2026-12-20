import { expect, test } from "vitest";
import { page } from "vitest/browser";

test("nests the semantic ladder under the box title", async () => {
  const box = page.getByRole("article", { name: "Semantic levels" });
  await expect
    .element(box.getByRole("heading", { name: "Level three", level: 3 }))
    .toBeVisible();
  await expect
    .element(box.getByRole("heading", { name: "Level four", level: 4 }))
    .toBeVisible();
  await expect
    .element(box.getByRole("heading", { name: "Level five", level: 5 }))
    .toBeVisible();
  await expect
    .element(box.getByRole("heading", { name: "Level six", level: 6 }))
    .toBeVisible();
});

test("keeps the element of a heading whose size changes", async () => {
  await expect
    .element(
      page
        .getByRole("article", { name: "Visual level" })
        .getByRole("heading", { name: "An h4 at the h2 size", level: 4 }),
    )
    .toBeVisible();
  await expect
    .element(
      page
        .getByRole("article", { name: "Size override" })
        .getByRole("heading", { name: "A small section title", level: 3 }),
    )
    .toBeVisible();
});

test("describes a heading with a paragraph", async () => {
  const box = page.getByRole("article", { name: "Description" });
  await expect
    .element(box.getByRole("heading", { name: "Getting started" }))
    .toBeVisible();
  await expect
    .element(
      box
        .getByRole("paragraph")
        .filter({ hasText: "Everything you need to set up a project." }),
    )
    .toBeVisible();
});

test("links a permalink to its heading", async () => {
  const heading = page
    .getByRole("article", { name: "Permalink" })
    .getByRole("heading", { name: "Anchored heading" });
  await expect
    .element(heading.getByRole("link", { name: "Anchored heading" }))
    .toHaveAttribute("href", "#permalink");
});
