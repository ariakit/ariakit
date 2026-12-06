import { q } from "@ariakit/test";
import { expect, test } from "vitest";

test("keeps the name outside the quoted words", () => {
  const figure = q.within(q.figure());
  const quote = figure.blockquote();
  expect(quote).toHaveTextContent(/^A calm interface/);
  expect(quote).not.toHaveTextContent("Mira Okafor");
  expect(figure.text(/^Mira Okafor/)).toBeVisible();
  expect(figure.text("Designing Calm Interfaces").tagName).toBe("CITE");
});
