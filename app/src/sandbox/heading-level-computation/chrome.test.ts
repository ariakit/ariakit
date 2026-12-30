import { expect, test } from "vitest";
import { page } from "vitest/browser";

test("standalone Heading defaults to native h1 without aria-level", async () => {
  const heading = page.getByRole("heading", {
    name: "Standalone heading",
    level: 1,
  });
  await expect.element(heading).toHaveProperty("tagName", "H1");
  await expect.element(heading).not.toHaveAttribute("aria-level");
});

test("Heading rendered as div falls back to role and aria-level", async () => {
  const heading = page.getByRole("heading", {
    name: "Rendered heading",
    level: 3,
  });
  await expect.element(heading).toHaveProperty("tagName", "DIV");
  await expect.element(heading).toHaveAttribute("role", "heading");
  await expect.element(heading).toHaveAttribute("aria-level", "3");
});

test("nested HeadingLevel clamps computed levels to h6", async () => {
  const heading = page.getByRole("heading", {
    name: "Clamped heading",
    level: 6,
  });
  await expect.element(heading).toHaveProperty("tagName", "H6");
  await expect.element(heading).not.toHaveAttribute("aria-level");
});

test("sibling headings share their parent level", async () => {
  await expect
    .element(page.getByRole("heading", { name: "First section", level: 2 }))
    .toHaveProperty("tagName", "H2");
  await expect
    .element(page.getByRole("heading", { name: "Second section", level: 2 }))
    .toHaveProperty("tagName", "H2");
  await expect
    .element(page.getByText("First section content"))
    .toBeInTheDocument();
  await expect
    .element(page.getByText("Second section content"))
    .toBeInTheDocument();
});
