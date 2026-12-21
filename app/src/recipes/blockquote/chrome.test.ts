import { expect, test } from "vitest";
import { page } from "vitest/browser";

function follows(element: Node, reference: Node) {
  return !!(
    reference.compareDocumentPosition(element) &
    Node.DOCUMENT_POSITION_FOLLOWING
  );
}

test("renders the quote as a blockquote between the paragraphs", async () => {
  const quote = page.getByRole("blockquote");
  const intro = page.getByText(/^The release notes/).element();
  const outro = page.getByText(/^The same fix covers/).element();
  await expect.element(quote).toMatchTextContent(/^Dialogs now return focus/);
  await expect.element(quote).not.toContainElement(intro);
  await expect.element(quote).not.toContainElement(outro);
  expect(follows(quote.element(), intro)).toBe(true);
  expect(follows(outro, quote.element())).toBe(true);
});
