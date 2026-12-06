import { q } from "@ariakit/test";
import { expect, test } from "vitest";

test("opens the section with a quote and its source", () => {
  expect(q.heading("Reliability")).toBeVisible();
  const figure = q.within(q.figure());
  expect(figure.blockquote()).toHaveTextContent(
    "Simplicity is prerequisite for reliability.",
  );
  expect(figure.blockquote()).not.toHaveTextContent("Dijkstra");
  expect(figure.text(/^Edsger W. Dijkstra/)).toBeVisible();
});
