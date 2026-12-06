import { q } from "@ariakit/test";
import { expect, test } from "vitest";

function follows(element: Node, reference: Node) {
  return !!(
    reference.compareDocumentPosition(element) &
    Node.DOCUMENT_POSITION_FOLLOWING
  );
}

test("renders the quote as a blockquote between the paragraphs", () => {
  const quote = q.blockquote();
  const intro = q.text(/^The release notes/);
  const outro = q.text(/^The same fix covers/);
  expect(quote).toHaveTextContent(/^Dialogs now return focus/);
  expect(quote).not.toContainElement(intro);
  expect(quote).not.toContainElement(outro);
  expect(follows(quote, intro)).toBe(true);
  expect(follows(outro, quote)).toBe(true);
});
