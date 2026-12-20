import { expect, test } from "vitest";
import { page } from "vitest/browser";
import { getAccessibilityNodes } from "#app/test-utils/browser/accessibility.ts";

const sentence = "The width of the column decides how fast people read.";

test("repeats a sentence of the article in an aside, not a blockquote", async () => {
  const article = page.getByRole("article");
  const pullQuote = article.getByText(sentence);
  expect(pullQuote.element().closest("aside")).not.toBeNull();
  await expect.element(page.getByRole("blockquote")).not.toBeInTheDocument();
  // Screen readers read the sentence again in the article text.
  await expect
    .element(article.getByText(new RegExp(`^${sentence} Long lines`)))
    .toBeVisible();
});

test("keeps the pull quote out of the landmarks", async () => {
  const readRoles = async () =>
    (await getAccessibilityNodes()).map((node) => node.role);
  await expect.poll(readRoles).toContain("article");
  const roles = await readRoles();
  expect(roles).not.toContain("complementary");
  expect(roles).not.toContain("blockquote");
});
