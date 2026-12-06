import { q } from "@ariakit/test";
import { expect, test } from "vitest";

const sentence = "The width of the column decides how fast people read.";

test("repeats a sentence of the article in an aside, not a blockquote", () => {
  const article = q.within(q.article());
  const pullQuote = article.text(sentence);
  expect(pullQuote.closest("aside")).not.toBeNull();
  expect(q.blockquote.maybe()).toBeNull();
  // Screen readers read the sentence again in the article text.
  expect(article.text(new RegExp(`^${sentence} Long lines`))).toBeVisible();
});
